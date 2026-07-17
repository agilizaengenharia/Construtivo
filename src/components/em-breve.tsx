import { Wrench } from "lucide-react";

export function EmBreve({ title, description }: { title: string, description: string }) {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold font-headline">{title}</h1>
        <p className="text-muted-foreground">
          {description}
        </p>
      </div>
      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed shadow-sm">
        <div className="flex flex-col items-center gap-1 text-center p-8">
          <Wrench className="h-12 w-12 text-muted-foreground" />
          <h3 className="text-2xl font-bold tracking-tight">
            Em breve
          </h3>
          <p className="text-sm text-muted-foreground">
            Esta funcionalidade está em desenvolvimento.
          </p>
        </div>
      </div>
    </div>
  );
}
