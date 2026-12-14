"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {toast} from "sonner";
import {getActiveDocument,saveSnapshot,updateActiveDocument} from "@/lib/storage";
import type {ActiveDocument,RewriteMode,RewriteResponse} from "@/lib/types";
import {applyRevision,paragraph,snapshot, type Range, type Revision} from "@/lib/workflow";
import {buildReferenceContext} from "@/lib/prompt-builder";
import {copyText} from "@/lib/clipboard";
import {exportDocx} from "@/lib/export-docx";

const rewriteModes: Array<{ value: RewriteMode; label: string }> = [
  { value: "full", label: "修改全文" },
  { value: "selection", label: "修改选中文本" },
  { value: "append", label: "追加内容" },
  { value: "polish", label: "润色当前段落" },
];

const quickInstructions = [
  "改成更正式的产品说明书语气",
  "补充操作步骤",
  "补充功能价值",
  "压缩选中文本",
  "扩写选中文本",
  "检查并减少空泛表达",
  "检查是否遗漏功能入口、关键字段、权限边界",
];

export default function Editor(){
  const router=useRouter(), field=useRef<HTMLTextAreaElement>(null);
  const [doc,setDoc]=useState<ActiveDocument|null>(),[body,setBody]=useState("");
  const [mode,setMode]=useState<RewriteMode>("full"),[instruction,setInstruction]=useState("");
  const [selection,setSelection]=useState<Range|null>(null),[caret,setCaret]=useState<number|null>(null);
  const [revision,setRevision]=useState<Revision|null>(null),[busy,setBusy]=useState(false);
  const [status,setStatus]=useState(""),[exporting,setExporting]=useState(false),[assistant,setAssistant]=useState(false);
  const [flash,setFlash]=useState(false);
  const restore=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const id=window.setTimeout(()=>{
      const active=getActiveDocument();
      setDoc(active);setBody(active?.content??"");
    },0);
    return ()=>window.clearTimeout(id);
  },[]);
  const save=useCallback(()=>{
    if(!doc)return false;
    const ok=updateActiveDocument({...doc,content:body,draft:{...doc.draft,documentContent:body}});
    setStatus(ok?"已保存 · "+new Date().toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"}):"这次修改还没保存，请复制或导出");
    return ok;
  },[body,doc]);
  useEffect(()=>{
    if(!doc)return;
    const timer=setTimeout(save,350);
    const flush=()=>{save()};
    window.addEventListener("pagehide",flush);
    document.addEventListener("click",flushLink,true);
    function flushLink(event:MouseEvent){if((event.target as HTMLElement).closest("a[href]")&&!save())event.preventDefault()}
    const shortcuts=(e:KeyboardEvent)=>{if(!e.isComposing&&(e.ctrlKey||e.metaKey)&&e.key==="s"){e.preventDefault();save()}};
    window.addEventListener("keydown",shortcuts);
    return ()=>{clearTimeout(timer);window.removeEventListener("pagehide",flush);window.removeEventListener("keydown",shortcuts);document.removeEventListener("click",flushLink,true)};
  },[save,doc]);
  const range=mode==="selection"?selection:mode==="polish"&&caret!==null?paragraph(body,caret):null;
  function capture(){
    const el=field.current;if(!el)return;
    const start=el.selectionStart,end=el.selectionEnd;
    setCaret(start);setSelection(end>start?{start,end,text:body.slice(start,end)}:null);
  }
  async function archive(){
    if(!doc||!body.trim())return false;
    const saved=await saveSnapshot(snapshot({...doc.draft,documentContent:body}));
    if(saved)toast.success("已保存到历史");else toast.error("未能保存历史，原稿保留");
    return saved;
  }
  async function rewrite(){
    if(!doc||!instruction.trim()||!body.trim()||busy)return;
    if((mode==="selection"||mode==="polish")&&!range?.text.trim()){toast.warning("请先选择要改写的内容");field.current?.focus();return}
    const base={original:body,range,mode};
    setBusy(true);setRevision(null);
    try{
      const request=await fetch((process.env.NEXT_PUBLIC_PRODDOC_PATH || "") + "/api/rewrite",{method:"POST",headers:{"Content-Type":"application/json"},
        signal:AbortSignal.timeout(120000),
        body:JSON.stringify({documentText:body,selectedText:range?.text||"",instruction,mode,referenceContext:buildReferenceContext(doc.draft)})});
      const res:RewriteResponse=await request.json();
      if(!request.ok||!res.ok||!res.result?.trim())throw Error(res.error||"未能生成修改建议。");
      setRevision({...base,proposal:res.result});
    }catch(e){toast.error(e instanceof Error?e.message:"修改失败，请重试。")}
    finally{setBusy(false)}
  }
  async function download(){
    if(!doc||!body.trim()||exporting)return;
    setExporting(true);
    try{await exportDocx(snapshot({...doc.draft,documentContent:body}))}
    catch{toast.error("Word 导出失败，请重试")}
    finally{setExporting(false)}
  }
  async function copy(content:string){
    if(await copyText(content)){toast.success("已复制");return}
    if(content===body){field.current?.focus();field.current?.select()}
    else{const el=document.getElementById("proposal") as HTMLTextAreaElement|null;el?.focus();el?.select()}
    toast.info("请选择文字手动复制");
  }
  const replacement=revision?applyRevision(revision,body,range):null;
  function apply(){
    if(!revision||replacement===null)return;
    const start=revision.range?.start??(revision.mode==="append"?body.length+2:0);
    setStatus("正在保存…");setBody(replacement);setRevision(null);setSelection(null);setAssistant(false);setFlash(true);
    requestAnimationFrame(()=>{
      const el=field.current;if(!el)return;
      const scroll=el.scrollTop;el.focus();el.setSelectionRange(start,start+revision.proposal.length);
      if(revision.mode==="append")el.scrollTop=el.scrollHeight;else if(revision.range)el.scrollTop=scroll;
    });
    setTimeout(()=>setFlash(false),1000);
    toast.success(revision.mode==="append"?"已追加到文末":"已替换 "+(revision.range?.text.length??body.length)+" 字");
  }
  if(doc===undefined)return <p className="pd-load">正在恢复草稿…</p>;
  if(!doc)return <main className="pd-entry"><h1>没有活动文档</h1><button className="pd-btn primary" onClick={()=>router.push("/workspace")}>返回工作台</button></main>;
  const meta=doc.draft;
  return <main className="pd-editor">
    <div className="pd-steps">
      <button onClick={()=>{if(save())router.push("/workspace")}}>← 工作台</button>
      <strong>{meta.moduleName} · {body.trim().length} 字</strong><span role="status">{status}</span>
      <button onClick={save}>保存草稿</button>
      <button disabled={!body.trim()} onClick={archive}>保存历史</button>
      <button onClick={()=>copy(body)} disabled={!body.trim()}>复制全文</button>
      <button disabled={!doc.initialContent} onClick={()=>restore.current?.showModal()}>恢复初稿</button>
      <button disabled={exporting||!body.trim()} onClick={download}>导出 Word</button>
      <button className="pd-toggle" onClick={()=>setAssistant(!assistant)}>修改助手</button>
    </div>
    <div className="pd-grid">
      <nav className="pd-side" aria-label="正文目录">
        <h2>目录</h2>
        {Array.from(body.matchAll(/^(?:#{1,4}\s+|[一二三四五六七八九十]+、|\d+\.\s+).+$/gm)).map(h=>
          <button className="toc-link" key={h.index} onClick={()=>{
            const el=field.current!;
            el.focus();el.setSelectionRange(h.index,h.index+h[0].length);
            el.scrollTop=Math.max(0,el.scrollHeight*h.index/Math.max(body.length,1)-48);
          }}>{h[0].replace(/^#+\s*/,"")}</button>)}
        <p>{meta.activeTemplateName||"未启用模板"}</p>
        {meta.referenceFiles.map(f=><p key={f.id}>{f.name} · {f.extractedText.length} 字</p>)}
      </nav>
      <section className="pd-paper">
        <textarea className={flash?"pd-flash":""} ref={field} aria-label="文档正文" value={body}
          onChange={e=>{setStatus("正在保存…");setBody(e.target.value);setSelection(null);setCaret(e.target.selectionStart)}}
          onSelect={capture} onKeyUp={capture} onMouseUp={capture}/>
      </section>
      <aside className={"pd-side pd-assistant"+(assistant?" show":"")} onKeyDown={e=>{if(e.key==="Escape")setAssistant(false)}}>
        <button className="pd-toggle" onClick={()=>setAssistant(false)}>收起</button>
        <h2>AI 修改助手</h2>
        <label>修改范围<select value={mode} disabled={busy} onChange={e=>{setMode(e.target.value as RewriteMode);setRevision(null)}}>
          {rewriteModes.map(m=><option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
        <div className="pd-meta">{mode==="full"?"全文 · "+body.length+" 字":mode==="append"?"追加到文末 · "+body.trim().split("\n").at(-1)?.slice(-40):range?"选中 "+range.text.length+" 字 · "+(range.text.length>56?range.text.slice(0,26)+"…"+range.text.slice(-26):range.text):mode==="selection"?"请在正文中选择文字":"请将光标置于目标段落"}</div>
        <details><summary>快捷指令</summary>{quickInstructions.map(t=><button className="pd-link" key={t} onClick={()=>setInstruction(t)}>{t}</button>)}</details>
        <label>修改要求<textarea rows={4} value={instruction} onChange={e=>setInstruction(e.target.value)} placeholder="例如，把任务协作改为工单流转"/></label>
        <button className="pd-btn primary" disabled={busy||!body.trim()||!instruction.trim()} onClick={rewrite}>{busy?"等待修改建议…":"生成修改建议"}</button>
        {revision&&<div className="pd-proposal">
          <strong>原文</strong><p>{revision.range?.text??(revision.mode==="append"?revision.original.split("\n").at(-1):revision.original)}</p>
          <strong>建议</strong><textarea id="proposal" readOnly rows={6} value={revision.proposal}/>
          {replacement===null?<p role="alert">正文或选区已改变。请重新选择原范围、重新生成或复制建议。</p>:
            <button className="pd-btn primary" onClick={apply}>{revision.mode==="append"?"追加到文末":revision.range?"替换所选 "+revision.range.text.length+" 字":"替换全文"}</button>}
          <div className="pd-actions"><button onClick={()=>copy(revision.proposal)}>复制建议</button><button onClick={()=>setRevision(null)}>放弃</button></div>
        </div>}
      </aside>
    </div>
    <dialog className="pd-modal" ref={restore}><h2>用初稿替换当前正文？</h2><div className="pd-actions">
      <button autoFocus onClick={()=>restore.current?.close()}>取消</button>
      <button onClick={async()=>{if(await archive()){setStatus("正在保存…");setBody(doc.initialContent!);restore.current?.close()}}}>保存历史后恢复</button>
      <button onClick={()=>{setStatus("正在保存…");setBody(doc.initialContent!);restore.current?.close()}}>直接恢复</button>
    </div></dialog>
  </main>
}