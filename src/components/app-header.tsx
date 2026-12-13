"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Files } from "lucide-react";
import {ThemeToggle} from "./theme-toggle";

export function AppHeader(){
  const path=usePathname();
  return <header className="pd-header">
    <Link href="/" className="pd-brand"><Files size={26}/>ProdDoc AI</Link>
    <nav aria-label="主导航">{[["workspace","工作台"],["templates","模板"],["history","历史"],["settings","设置"]].map(([slug,name])=>
      <Link key={slug} aria-current={path==="/"+slug?"page":undefined} href={"/"+slug}>{name}</Link>)}</nav>
    <ThemeToggle/>
  </header>
}