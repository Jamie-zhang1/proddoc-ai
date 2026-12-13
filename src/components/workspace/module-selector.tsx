"use client";
import {useState} from "react";
import { Plus, X } from "lucide-react";
import {toast} from "sonner";
import {productTypes,targetUsers,demoProjects} from "@/lib/mock-data";
import {previewModules} from "@/lib/workflow";
import { ReferenceMaterialUploader } from "../reference-material-uploader";
import { ScreenshotUploader } from "../screenshot-uploader";
import type {WorkspaceDraft,WorkspaceModuleItem} from "@/lib/types";

export type PanelProps={draft:WorkspaceDraft;update:(d:Partial<WorkspaceDraft>)=>void};
export function ModuleSelector({draft:d,update}:PanelProps){
  const [parent,setParent]=useState(""),[child,setChild]=useState(""),[batch,setBatch]=useState("");
  const list=d.modules??[];
  const preview=previewModules(batch,list);
  function select(modules:WorkspaceModuleItem[],m?:WorkspaceModuleItem){
    const next=m??modules.find(x=>x.parent===d.parentModule&&x.child===d.moduleName)??modules[0];
    update({modules,parentModule:next?.parent||"",moduleName:next?.child||""});
  }
  function add(){
    if(!child.trim())return toast.warning("请输入功能模块");
    const item={parent:parent.trim()||"未分类",child:child.trim()};
    if(list.some(m=>m.parent===item.parent&&m.child===item.child))return toast.warning("该模块已存在");
    select([...list,item]);setChild("");
  }
  function rename(i:number){
    const m=list[i],value=window.prompt("修改功能模块名称",m.child)?.trim();
    if(!value||value===m.child)return;
    if(list.some(n=>n.parent===m.parent&&n.child===value))return toast.warning("该模块已存在");
    const next={...m,child:value};
    select(list.map((n,j)=>j===i?next:n),m.parent===d.parentModule&&m.child===d.moduleName?next:undefined);
  }
  return <>
    <h2>本次材料</h2>
    <label>产品名称<input id="productName" maxLength={100} placeholder="输入产品名称" value={d.productName} onChange={e=>update({productName:e.target.value})}/></label>
    <label>产品类型<select value={d.productType} onChange={e=>update({productType:e.target.value as WorkspaceDraft["productType"]})}>{productTypes.map(v=><option key={v}>{v}</option>)}</select></label>
    <label>目标用户<select value={d.targetUser} onChange={e=>update({targetUser:e.target.value as WorkspaceDraft["targetUser"]})}>{targetUsers.map(v=><option key={v}>{v}</option>)}</select></label>
    <h3>功能模块</h3>
    <div className="pd-form" onKeyDown={e=>{if(e.key==="Enter"&&!e.nativeEvent.isComposing&&e.target instanceof HTMLInputElement){e.preventDefault();add()}}}>
      <input id="parent" aria-label="所属一级模块" placeholder="所属一级模块（可选）" value={parent} onChange={e=>setParent(e.target.value)}/>
      <input id="child" aria-label="功能模块名称" placeholder="功能模块名称" value={child} onChange={e=>setChild(e.target.value)}/>
      <button className="pd-btn" onClick={add}><Plus size={16}/>添加模块</button>
    </div>
    <details>
      <summary>批量导入</summary>
      <textarea rows={4} placeholder="一级模块 ＞ 功能模块，每行一组" aria-label="批量模块" value={batch} onChange={e=>setBatch(e.target.value)}/>
      {batch&&preview.map((m,i)=><p key={i}>{i+1}. {m.issue||m.parent+" › "+m.child}</p>)}
      <button className="pd-link" disabled={!batch||!preview.some(m=>!m.issue)} onClick={()=>{const valid=preview.filter(m=>!m.issue).map(({parent,child})=>({parent,child}));select([...list,...valid]);toast.success("已导入 "+valid.length+" 个模块")}}>导入有效行</button>
    </details>
    <details><summary>示例快速填充</summary>{demoProjects.map(project=><button key={project.id} className="pd-link" onClick={()=>{
      const items=project.modules.flatMap(g=>g.children.map(child=>({parent:g.name,child})));
      const merged=[...list];for(const m of items)if(!merged.some(n=>n.parent===m.parent&&n.child===m.child))merged.push(m);
      select(merged);update({productName:project.productName,productType:project.productType});
    }}>{project.name}</button>)}</details>
    {!!list.length&&<><p>已整理 {list.length} 个模块，点选本次生成对象</p>
      {list.map((m,i)=><div className="module-line" key={i}>
        <button aria-pressed={d.moduleName===m.child&&d.parentModule===m.parent} onClick={()=>select(list,m)}>{m.parent} › {m.child}</button>
        <button aria-label={"重命名 "+m.child} onClick={()=>rename(i)}>改名</button>
        <button aria-label={"移除 "+m.child} onClick={()=>select(list.filter((_,j)=>i!==j))}><X size={16}/></button>
      </div>)}
      <button className="pd-link" onClick={()=>{if(confirm("清空模块列表？现有正文保留。"))select([])}}>清空模块</button></>}
    <h3>参考材料</h3>
    <ReferenceMaterialUploader files={d.referenceFiles} onChange={referenceFiles=>update({referenceFiles})}/>
    <h3 id="screenshots">对照截图</h3>
    <ScreenshotUploader screenshots={d.screenshots} onChange={screenshots=>update({screenshots})}/>
  </>
}
