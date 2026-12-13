import {defaultDraft} from "./mock-data";
import type {WorkspaceDraft, WorkspaceModuleItem, HistoryRecord, GenerationMode} from "./types";

export const modeLabels:Record<GenerationMode,string>={prompt:"提示词辅助",api:"API 自动生成",mock:"本地示例"};
export const actions:Record<GenerationMode,string>={prompt:"生成提示词",api:"调用 API 生成正文",mock:"生成 Mock 文档"};
export const modes:GenerationMode[]=["prompt","api","mock"];

export function sample():WorkspaceDraft{
  return {...defaultDraft,productName:"智能客户工作台",targetUser:"终端使用者",parentModule:"客服协作",moduleName:"任务协作",
    modules:["客户档案","任务协作","数据看板"].map(child=>({parent:"客服协作",child})),
    referenceWriting:"面向客服团队说明功能入口和负责人的分配方式。",generationMode:"mock"};
}
export function previewModules(text:string, existing:WorkspaceModuleItem[]){
  const seen=new Set(existing.map(m=>JSON.stringify([m.parent,m.child])));
  return text.split(/\r?\n/).map(line=>{
    const pos=line.search(/[>＞—-]/);
    const parent=pos<0?"未分类":line.slice(0,pos).trim();
    const child=line.slice(pos+1).trim();
    const key=JSON.stringify([parent,child]);
    const issue=!line.trim()?"空行":!parent||!child?"缺少一级模块或功能模块":seen.has(key)?"重复":"";
    if(!issue)seen.add(key);
    return {parent,child,issue};
  });
}

export function snapshot(d:WorkspaceDraft):HistoryRecord{
  const mode=d.sourceMode||d.generationMode;
  return {
    id:globalThis.crypto?.randomUUID?.()||String(Date.now())+Math.random(),
    productName:d.productName,productType:d.productType,targetUser:d.targetUser,parentModule:d.parentModule,
    title:(d.moduleName||"功能模块")+d.documentType,moduleName:d.moduleName,documentType:d.documentType,
    content:d.documentContent,prompt:d.sourcePrompt??d.prompt,generationMode:mode,
    generatedBy:mode==="prompt"?"prompt-assisted":mode,createdAt:new Date().toISOString(),status:"已保存"
  };
}

export type Range={start:number;end:number;text:string};
export function paragraph(text:string,caret:number):Range|null{
  const start=caret===0?0:text.lastIndexOf("\n",caret-1)+1;
  const next=text.indexOf("\n",caret);
  const end=next<0?text.length:next;
  const part=text.slice(start,end);
  return part.trim()?{start,end,text:part}:null;
}
export type Revision={original:string;range:Range|null;mode:"full"|"append"|"selection"|"polish";proposal:string};
export function applyRevision(rev:Revision,body:string,current:Range|null){
  if(body!==rev.original||!rev.proposal.trim())return null;
  if(rev.mode==="full")return rev.proposal;
  if(rev.mode==="append")return body+"\n\n"+rev.proposal.trim();
  const r=rev.range;
  if(!r||!current||r.start!==current.start||r.end!==current.end||body.slice(r.start,r.end)!==r.text)return null;
  return body.slice(0,r.start)+rev.proposal+body.slice(r.end);
}