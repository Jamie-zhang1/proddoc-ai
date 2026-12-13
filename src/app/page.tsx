"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PaperCloud } from "@/components/paper-cloud";
import { ArrowRight } from "lucide-react";
import { getWorkspaceDraftAsync } from "@/lib/storage";
import type { WorkspaceDraft } from "@/lib/types";
export default function Home(){
  const [draft,setDraft]=useState<WorkspaceDraft|null>(),[error,setError]=useState("");
  useEffect(()=>{getWorkspaceDraftAsync().then(d=>setDraft(d&&(d.productName||d.moduleName||d.documentContent||d.prompt||d.referenceFiles?.length||d.screenshots?.length)?d:null)).catch(()=>setError("草稿未能完整恢复。请先检查备份与存储权限。"))},[]);
  return <main className="pd-entry">
    <PaperCloud/>
    <div className="desk-focus">
    <svg className="desk-mark" aria-hidden="true" viewBox="0 0 64 58" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round">
      <path d="M5 14l29-9 12 39-29 9Z" fill="#fdca52"/><path d="M18 6h30v43H18Z" fill="#a4c9ff"/>
      <path d="M30 4l20 5 7 12-8 33-29-7Z" fill="#fffffa"/><path d="M50 9l-2 10 9 2M32 23l15 4M30 30l15 4M28 37l9 2"/>
    </svg>
    {error?<p role="alert">{error}</p>:draft===undefined?<p>正在恢复草稿…</p>:<>
      <h1>{draft?(draft.productName||draft.moduleName||"未命名草稿"):"写一份产品说明书"}</h1>
      <p>{draft?[draft.moduleName,draft.documentType,draft.savedAt?"上次保存 "+new Date(draft.savedAt).toLocaleString():""].filter(Boolean).join(" · "):"把资料和截图整理成一份可以交付的 Word 文档。"}</p>
      <div className="pd-actions">
        <Link href="/workspace" className="pd-btn primary">{draft?"继续编辑":"新建说明书"}<ArrowRight size={17}/></Link>
        <Link href="/templates#extract" className="pd-btn">从旧文档提取模板</Link>
      </div>
      <Link className="pd-link" href={draft?"/workspace?new=1":"/workspace?demo=1"}>{draft?"新建说明书":"用示例开始"}</Link>
    </>}
  </div>
  </main>
}