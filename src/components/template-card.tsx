"use client";

import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { getTemplateConfig } from "@/lib/mock-data";
import { saveActiveTemplate } from "@/lib/storage";
import type { TemplateItem } from "@/lib/types";

type TemplateCardProps = {
  template: TemplateItem;
  active?: boolean;
  onEnabled?: (id: string) => void;
};


export function TemplateCard({ template, active, onEnabled }: TemplateCardProps) {
  const router = useRouter();

  function enableTemplate() {
    const config = getTemplateConfig(template);
    if(!confirm("启用后使用"+config.documentType+" · "+config.outputStyle+"，现有正文会保留。继续吗？"))return;
    const saved = saveActiveTemplate({ ...template, ...config });

    if (!saved) {
      toast.error("模板启用失败，请检查浏览器本地存储");
      return;
    }

    onEnabled?.(template.id);
    toast.success(`已启用「${template.name}」，正在前往工作台`);
    router.push("/workspace");
  }

  return (
    <Card className={active ? "hover-lift flex h-full flex-col rounded-2xl border-indigo-200 border-l-indigo-600 border-l-4 bg-indigo-50/60 shadow-md ring-1 ring-indigo-100 dark:border-indigo-500/30 dark:border-l-indigo-400 dark:bg-indigo-500/10" : "hover-lift flex h-full flex-col rounded-2xl border-slate-200 bg-white shadow-sm transition-colors hover:border-indigo-200 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-200"}>
      <CardHeader>
        <div className="pd-tab">{active?"使用中":"系统模板"}</div>
        <CardTitle className="text-base font-medium text-slate-900 dark:text-slate-100">{template.name}</CardTitle>
        <p className="text-sm leading-6 text-slate-600 dark:text-slate-400">适用场景：{template.scenario}</p>
      </CardHeader>
      <CardContent className="flex-1 space-y-4">
        <div>
          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">输出结构</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {template.structure.slice(0,3).map((item) => (
              <Badge key={item} variant="secondary" className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {item}
              </Badge>
            ))}
          </div>
        </div>
        <div>
          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">推荐使用对象</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {template.audience.map((item) => (
              <Badge key={item} variant="outline">
                {item}
              </Badge>
            ))}
          </div>
        </div>
      </CardContent>
      <CardFooter>
        <Button
          type="button"
          className="w-full"
          variant={active ? "default" : "outline"}
          onClick={enableTemplate}
        >
          <CheckCircle2 className="size-4" />
          启用并进入工作台
        </Button>
      </CardFooter>
    </Card>
  );
}
