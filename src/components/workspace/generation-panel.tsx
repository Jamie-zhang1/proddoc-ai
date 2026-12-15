"use client";
import Link from "next/link";
import {useState} from "react";
import {toast} from "sonner";
import {copyText} from "@/lib/clipboard";
import type {PanelProps} from "./module-selector";
import {PaperArt} from "@/components/paper-cloud";
import {modeLabels} from "@/lib/workflow";
import {buildPrompt} from "@/lib/prompt-builder";

type Props=PanelProps & {
  tab:"prompt"|"document"; changeTab:(v:"prompt"|"document")=>void;
  archive:()=>Promise<boolean>; open:()=>void; more:()=>void; restore:()=>void;
  busy:boolean;error:string;start:()=>void;
};
function Reading({text}:{text:string}){
  return <article id="reading-copy" aria-label="文档正文">{text.split(/\r?\n/).map((line,i)=>{
    const heading=line.match(/^(#{1,6})\s+(.+)$/);
    if(heading)return heading[1].length===1?<h2 key={i}>{heading[2]}</h2>:<h3 key={i}>{heading[2]}</h3>;
    if(!line.trim())return null;
    return <p key={i}>{line.replace(/^[-*] /,"• ").split(/(\*\*[^*]+\*\*)/g).map((part,j)=>part.startsWith("**")&&part.endsWith("**")?<strong key={j}>{part.slice(2,-2)}</strong>:part)}</p>
  })}</article>
}
export function GenerationPanel({draft:d,update,tab,changeTab,archive,open,more,restore,busy,error,start}:Props){
  const [manual,setManual]=useState(false);
  const content=d.documentContent,has=!!content.trim();
  const changed=has&&d.sourcePrompt!==undefined&&buildPrompt(d)!==d.sourcePrompt;
  const count=d.referenceFiles.filter(f=>f.status==="parsed").length;
  const pending=d.referenceFiles.length-count;
  async function copy(text:string){
    if(await copyText(text))toast.success("已复制");
    else{const field=document.getElementById("preview-text") as HTMLTextAreaElement|null;field?.focus();field?.select();const article=document.getElementById("reading-copy");if(article)window.getSelection()?.selectAllChildren(article);toast.info("请手动复制选中文字")}
  }
  return <>
    <div className="pd-switch">
      <button aria-pressed={tab==="prompt"} onClick={()=>changeTab("prompt")}>提示词</button>
      <button aria-pressed={tab==="document"} onClick={()=>changeTab("document")}>文档预览</button>
    </div>
    <div className="pd-meta">当前生成对象　{d.parentModule?d.parentModule+" › "+d.moduleName:"尚未选择模块"}<br/>已解析 {count} 份材料{pending?" · "+pending+" 份未纳入":""} · 对照截图 {d.screenshots.length} 张</div>
    {changed&&<p className="pd-warning">资料有变化，当前仍是上次生成的正文。{d.sourceModule&&"原模块为 "+d.sourceModule}</p>}
    {error&&<p role="alert" className="pd-error">{error} <Link href="/settings">检查设置</Link></p>}
    {tab==="prompt"?<>
      <h1>{d.productName||"写作提示词"}</h1>
      {d.prompt&&d.prompt!==buildPrompt(d)&&<p className="pd-warning">材料已更改，请重新生成提示词。</p>}
      <textarea id="preview-text" readOnly aria-label="提示词" value={d.prompt} placeholder="填写产品和模块信息，生成提示词后在这里查看。"/>
      <div className="pd-actions"><button disabled={!d.prompt} onClick={()=>copy(d.prompt)}>复制提示词</button><button onClick={()=>{changeTab("document");setManual(true)}}>粘贴正文</button></div>
    </>:<>
      {has||manual?<><h1>{d.productName||"未命名文档"}</h1>
        <div className="paper-caption"><p>{d.documentType} · {modeLabels[d.sourceMode??d.generationMode]} · {content.trim().length} 字</p>
        <button className="pd-link" disabled={busy||!has} onClick={()=>setManual(v=>!v)}>{manual?"阅读排版":"编辑正文"}</button></div>
        {!manual&&has?<Reading text={content}/>:<>
        <textarea id="preview-text" aria-label="文档正文" disabled={busy} placeholder="在此粘贴或输入正文" value={content}
          onChange={e=>{setManual(true);update({documentContent:e.target.value,...(!has?{sourceMode:"prompt" as const,sourcePrompt:buildPrompt(d),sourceModule:d.moduleName}:{})})}}/></>}
        <div className="pd-actions">
          <button disabled={!has||busy} onClick={open}>打开全文编辑</button>
          <button disabled={!has} onClick={()=>copy(content)}>复制全文</button>
          <button disabled={!has} onClick={()=>void archive()}>保存历史</button>
          <button disabled={!has} onClick={more}>导出 Word</button>
          <details><summary>更多</summary>
            <button disabled={!d.initialDocumentContent} onClick={restore}>恢复初稿</button>
            <button disabled={!has} onClick={()=>{if(confirm("清空当前正文和提示词？产品配置与历史保留。")){update({documentContent:"",prompt:"",initialDocumentContent:"",sourcePrompt:undefined,sourceMode:undefined});setManual(false)}}}>清空结果</button>
          </details>
        </div>
      </>:<div className="pd-empty pd-start">
        <div className="pd-papers"><PaperArt kind="photo"/><PaperArt kind="brief"/><PaperArt kind="pencil"/></div>
        <h1>{d.productName.trim()||"写一份"+d.documentType}</h1>
        <p>{busy?"正在根据材料整理正文…":!d.productName.trim()?"先写下产品名称，再添加要介绍的功能。":!d.moduleName?"添加一个功能模块，就可以开始写了。":d.moduleName+" · "+d.documentType}</p>
        {(!d.productName.trim()||!d.moduleName)&&<button disabled={busy} className="pd-btn" onClick={start}>{d.productName.trim()?"添加功能模块":"填写产品名称"}</button>}
        <button disabled={busy} className="pd-link" onClick={()=>setManual(true)}>粘贴已有正文</button>
      </div>}
    </>}
  </>
}