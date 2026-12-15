"use client";
import {useState,useEffect,useRef} from "react";
import {useRouter} from "next/navigation";
import {toast} from "sonner";
import {ModuleSelector} from "@/components/workspace/module-selector";
import {DocumentConfig} from "@/components/workspace/document-config";
import {PaperArt} from "@/components/paper-cloud";
import {GenerationPanel} from "@/components/workspace/generation-panel";
import {ExportDialog} from "@/components/document-preview";
import {TourOverlay} from "@/components/tour-overlay";
import {buildPrompt} from "@/lib/prompt-builder";
import {generateMockDocument} from "@/lib/document-generator";
import {defaultDraft} from "@/lib/mock-data";
import {getWorkspaceDraftAsync,saveWorkspaceDraft,saveSnapshot,getGenerationPreferences,saveActiveDocument,
  getActiveTemplate,detachTemplate,getModelParams,addActivity,clearActiveDocument} from "@/lib/storage";
import {actions,modeLabels,modes,snapshot,hasDraftMaterial,sampleDocument} from "@/lib/workflow";
import type {WorkspaceDraft,GenerationMode} from "@/lib/types";

type Pane="materials"|"settings"|"preview";
type Intent=GenerationMode|"restore"|"reset";
const steps=[["materials","材料"],["template","模板"],["settings","设置"],["preview","预览"]] as const;
export default function Workspace(){
  const router=useRouter();
  const [d,set]=useState<WorkspaceDraft>(defaultDraft);
  const [ready,setReady]=useState(false),[loadError,setLoadError]=useState("");
  const [tour,setTour]=useState(false),[saved,setSaved]=useState("");
  const [pane,setPane]=useState<Pane>("materials"),[tab,setTab]=useState<"prompt"|"document">("document");
  const [exporting,setExporting]=useState(false),[intent,setIntent]=useState<Intent|null>(null);
  const [stage,setStage]=useState(""),[error,setError]=useState("");
  const dialog=useRef<HTMLDialogElement>(null), lock=useRef(false);
  const latest=useRef(d);
  const busy=!!stage;
  function update(patch:Partial<WorkspaceDraft>){
    setSaved('正在保存…');
    set(prev=>({...prev,...patch}));
  }
  useEffect(()=>{
    let cancelled=false;
    async function init(){
      const existing=await getWorkspaceDraftAsync();
      if(cancelled)return;
      const prefs=getGenerationPreferences(),active=getActiveTemplate();
      let next={...defaultDraft,...prefs,...existing};
      const params=new URLSearchParams(window.location.search);
      if(params.has("demo")){
        if(hasDraftMaterial(existing)||active)toast.info("已保留上次的草稿和模板，未载入示例。");
        else {
          next=sampleDocument();
          next.sourcePrompt=next.prompt=buildPrompt(next);
        }
      }
      if(params.has("new"))setIntent("reset");
      if(params.has("new")||params.has("demo"))history.replaceState(history.state,"",(process.env.NEXT_PUBLIC_PRODDOC_PATH || "") + "/workspace");
      if(active&&active.id!==next.activeTemplateId){
        next={...next,documentType:active.documentType,outputStyle:active.outputStyle,
          activeTemplateId:active.id,activeTemplateName:active.name,activeTemplateStructure:active.structure,customTemplate:active.customTemplate};
      }else if(!active&&next.activeTemplateId){
        next={...next,activeTemplateId:undefined,activeTemplateName:undefined,activeTemplateStructure:undefined,customTemplate:undefined};
      }
      if(!next.modules?.length&&next.moduleName)next.modules=[{parent:next.parentModule||"未分类",child:next.moduleName}];
      if(next.documentContent&&!next.sourcePrompt){next.sourcePrompt=next.prompt||buildPrompt(next);next.sourceMode=next.generationMode}
      set(next);setReady(true);
      if(next.prompt&&!next.documentContent)setTab("prompt");
      const target=window.location.hash.slice(1);
      if(target==="materials"||target==="settings"||target==="preview")setPane(target);
      else if(target==="screenshots")setPane("materials");
      else if(next.documentContent||next.prompt)setPane("preview");
    }
    init().catch(e=>{if(!cancelled)setLoadError(e.message||"未能恢复草稿")});
    return ()=>{cancelled=true};
  },[]);
  useEffect(()=>{
    if(!ready)return;
    latest.current=d;
    let current=true;
    void saveWorkspaceDraft(d).then(ok=>{
      if(current)setSaved(ok?"已保存 · "+new Date().toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"}):"这次修改还没保存，请复制或导出");
    });
    return ()=>{current=false};
  },[d,ready]);
  useEffect(()=>{
    if(ready && window.location.hash==="#screenshots")document.getElementById("screenshots")?.scrollIntoView({block:"center"});
  },[ready]);
  useEffect(()=>{if(intent)dialog.current?.showModal()},[intent]);
  async function archive(){
    if(!d.documentContent.trim()){toast.warning("请先填写正文");return false}
    const ok=await saveSnapshot(snapshot(d));
    if(ok)toast.success("已保存一份历史版本");else toast.error("保存历史失败，请保留当前稿");
    return ok;
  }
  async function openEditor(){
    if(!await saveWorkspaceDraft(d)||!saveActiveDocument({draft:d,content:d.documentContent,initialContent:d.initialDocumentContent,
        longPlan:d.longDocumentPlan,updatedAt:new Date().toISOString()})){
      toast.error("草稿未保存，请复制正文或导出后再试");return;
    }
    router.push("/editor");
  }
  async function execute(mode:Intent,confirmed=false){
    if(lock.current)return;
    const changed=!!d.documentContent.trim()&&d.documentContent!==d.initialDocumentContent;
    if(!confirmed&&(mode==="reset"||mode==="restore"||(changed&&mode!=="prompt"))){setIntent(mode);return}
    if(mode==="reset"){
      detachTemplate();clearActiveDocument();set({...defaultDraft,...getGenerationPreferences()});
      setPane("materials");setTab("document");setError("");return;
    }
    if(mode==="restore"){update({documentContent:d.initialDocumentContent||""});setTab("document");return}
    const missing=!d.productName.trim()?"productName":!d.parentModule.trim()||!d.moduleName.trim()?"child":"";
    if(missing){
      setPane("materials");toast.warning(missing==="child"?"请先添加一个完整模块":"请填写产品名称");
      requestAnimationFrame(()=>document.getElementById(missing)?.focus());return;
    }
    const omitted=d.referenceFiles.filter(f=>f.status!=="parsed");
    if(omitted.length&&!confirm("以下材料未解析完成或解析失败。只使用就绪材料继续？\n"+omitted.map(f=>f.name).join("\n")))return;
    lock.current=true;setError("");setPane("preview");
    const prompt=buildPrompt(d);
    try{
      if(mode==="prompt"){
        update({prompt,generationMode:mode});setTab("prompt");
        addActivity({type:"prompt",title:d.moduleName+" · 提示词",description:d.documentType,productName:d.productName,moduleName:d.moduleName,content:prompt});
        return;
      }
      let text="";
      if(mode==="api"){
        if(!navigator.onLine)throw Error("网络已断开，请联网后重试。");
        for(let retry=0;retry<2;retry++){
          const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),120000);
          try{
            setStage(retry?"正在重试连接…":"等待模型返回…");
            const res=await fetch((process.env.NEXT_PUBLIC_PRODDOC_PATH || "") + "/api/generate",{method:"POST",headers:{"Content-Type":"application/json"},
              body:JSON.stringify({prompt,mode:"document",documentType:d.documentType,temperature:getModelParams().temperature}),signal:controller.signal});
            setStage("正在读取正文…");
            const data=await res.json().catch(()=>({error:"返回格式无法解析。"}));
            if(!res.ok||typeof data?.content!=="string"||!data.content.trim())throw Error(res.status===429?"请求过于频繁，请稍后重试。":data?.error||"没有返回有效正文。");
            text=data.content;break;
          }catch(e){
            if(e instanceof TypeError&&retry===0)continue;
            if(controller.signal.aborted)throw Error("等待超过 120 秒，请重试。");
            throw e;
          }finally{clearTimeout(timer)}
        }
      }else{
        text=generateMockDocument({...d,prompt});
      }
      if(latest.current.documentContent!==d.documentContent)throw Error("正文已更改，旧请求没有覆盖当前文档。");
      update({prompt,generationMode:mode,documentContent:text,initialDocumentContent:text,sourceMode:mode,sourcePrompt:prompt,sourceModule:d.moduleName});
      setTab("document");setPane("preview");
      addActivity({type:mode==="api"?"api-call":"document",title:modeLabels[mode]+" · "+d.moduleName,
        description:d.documentType,productName:d.productName,moduleName:d.moduleName});
    }catch(e){setError(e instanceof Error?e.message:"未能生成正文，请重试。")}
    finally{lock.current=false;setStage("")}
  }
  useEffect(()=>{
    function shortcut(e:KeyboardEvent){
      if(!ready||intent||exporting||document.querySelector("dialog[open]")||e.repeat||e.isComposing||e.keyCode===229||!(e.ctrlKey||e.metaKey))return;
      if(e.key.toLowerCase()==="s"){e.preventDefault();void archive()}
      if(e.key==="Enter"){e.preventDefault();void execute(e.shiftKey?"api":"prompt")}
    }
    window.addEventListener("keydown",shortcut);return()=>window.removeEventListener("keydown",shortcut);
  });
  if(!ready)return <p className="pd-load" role="status">{loadError||"正在恢复草稿…"}</p>;
  const props={draft:d,update};
  function switchPane(target:Pane){
    setPane(target);
    requestAnimationFrame(()=>document.querySelector<HTMLElement>("#"+target)?.focus({preventScroll:true}));
  }
  return <main className="pd-work" data-pane={pane}>
    {tour&&<TourOverlay onFinish={()=>setTour(false)}/>}
    <div className="pd-steps">
      {steps.map(([v,name],i)=><button key={v} aria-pressed={pane===v} onClick={()=>v==="template"?router.push("/templates"):switchPane(v)}><small>0{i+1}</small>{name}</button>)}
      <span role="status">{saved}</span>
      <button onClick={()=>setTour(true)}>使用指南</button>
      <button onClick={()=>execute("reset")} disabled={busy}>重置</button>
    </div>
    <div className="pd-grid">
      <aside className="pd-side" id="materials" tabIndex={-1}><PaperArt kind="file"/><ModuleSelector {...props}/></aside>
      <section className="pd-paper" id="preview" tabIndex={-1}>
        <GenerationPanel {...props} start={()=>{
          setPane("materials");
          requestAnimationFrame(()=>document.getElementById(!d.productName.trim()?"productName":"child")?.focus());
        }} tab={tab} changeTab={setTab} archive={archive} open={()=>void openEditor()} restore={()=>execute("restore")} more={()=>setExporting(true)} busy={busy} error={error}/>
      </section>
      <aside id="settings" tabIndex={-1} className="pd-side">
        <button className="pd-close" onClick={()=>switchPane("preview")}>关闭设置</button><PaperArt kind="swatches"/><DocumentConfig {...props}/>
      </aside>
    </div>
    <div className="pd-bar">
      <span>{d.productName||"未命名产品"}　/　{d.moduleName||"未选模块"} · {modeLabels[d.generationMode]}</span>
      <details><summary>更多</summary><div>{modes.filter(m=>m!==d.generationMode).map(m=><button disabled={busy} key={m} onClick={e=>{e.currentTarget.closest("details")?.removeAttribute("open");void execute(m)}}>{actions[m]}</button>)}
        <button onClick={()=>archive()}>保存历史</button></div></details>
      <button className="pd-btn primary" disabled={busy} onClick={()=>execute(d.generationMode)}>{stage||actions[d.generationMode]}</button>
    </div>
    {exporting&&<ExportDialog draft={d} onClose={()=>setExporting(false)}/>}
    {intent&&<dialog ref={dialog} className="pd-modal" onCancel={()=>setIntent(null)}>
      <h2>{intent==="reset"?"重置工作区":intent==="restore"?"恢复初稿":"重新生成正文"}</h2>
      <p>{intent==="reset"?"清空本轮材料、设置与正文。已保存的历史和模板保留。":"本次操作将替换当前精修内容。"}</p>
      <div className="pd-actions">
        <button autoFocus onClick={()=>setIntent(null)}>取消</button>
        {d.documentContent.trim()&&<button onClick={async()=>{if(await archive()){setIntent(null);await execute(intent,true)}}}>保存历史后{intent==="reset"?"重置":intent==="restore"?"恢复":"生成"}</button>}
        <button onClick={()=>{setIntent(null);void execute(intent,true)}}>{intent==="reset"?"确认重置":intent==="restore"?"放弃改动并恢复":"放弃改动并生成"}</button>
      </div>
    </dialog>}
  </main>
}
