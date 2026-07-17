'use client';

import { Wrench } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface ReportPlaceholderProps {
  title: string;
  description: string;
  requirements: string[];
}

export function ReportPlaceholder({ title, description, requirements }: ReportPlaceholderProps) {
  return (
    <Card>
      <CardContent className="flex flex-1 items-center justify-center rounded-lg border border-dashed shadow-sm p-8 h-96">
        <div className="flex flex-col items-center gap-2 text-center">
          <Wrench className="h-12 w-12 text-muted-foreground" />
          <h3 className="text-2xl font-bold tracking-tight">{title}</h3>
          <p className="text-sm text-muted-foreground max-w-md">{description}</p>
          <div className="mt-4 text-left bg-muted/50 p-4 rounded-lg border max-w-lg">
            <h4 className="font-semibold text-sm mb-2">Para ativar este relatório, é necessário:</h4>
            <ul className="list-disc list-inside space-y-1 text-xs text-muted-foreground">
              {requirements.map((req, index) => (
                <li key={index}>{req}</li>
              ))}
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
