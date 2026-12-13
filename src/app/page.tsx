"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, FileText, Image as Photo, NotebookTabs } from "lucide-react";
import { getWorkspaceDraftAsync } from "@/lib/storage";
import type { WorkspaceDraft } from "@/lib/types";
export default function Home(){
  const [draft,setDraft]=useState<WorkspaceDraft|null>(),[error,setError]=useState("");
  useEffect(()=>{getWorkspaceDraftAsync().then(d=>setDraft(d&&(d.productName||d.moduleName||d.documentContent||d.prompt||d.referenceFiles?.length||d.screenshots?.length)?d:null)).catch(()=>setError("草稿未能完整恢复。请先检查备份与存储权限。"))},[]);
  return <main className="pd-entry">
    <div className="pd-stack" aria-hidden="true">
      <div><FileText/>参考资料<i/><i/><i/></div>
      <div><Photo/>对照截图<span>▧</span></div>
      <div><NotebookTabs/>说明书<i/><i/><i/><i/></div>
    </div>
    {error?<p role="alert">{error}</p>:draft===undefined?<p>正在恢复草稿…</p>:<>
      <h1>{draft?(draft.productName||draft.moduleName||"未命名草稿"):"写一份产品说明书"}</h1>
      <p>{draft?[draft.moduleName,draft.documentType,draft.savedAt?"上次保存 "+new Date(draft.savedAt).toLocaleString():""].filter(Boolean).join(" · "):"从一个功能模块开始，整理材料、写正文，再导出 Word。"}</p>
      <div className="pd-actions">
        <Link href="/workspace" className="pd-btn primary">{draft?"继续编辑":"新建说明书"}<ArrowRight size={17}/></Link>
        <Link href="/templates#extract" className="pd-btn">从旧文档提取模板</Link>
      </div>
      <Link className="pd-link" href={draft?"/workspace?new=1":"/workspace?demo=1"}>{draft?"新建说明书":"用示例开始"}</Link>
    </>}
  </main>
}