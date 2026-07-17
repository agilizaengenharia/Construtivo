
"use client"

import * as React from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface SearchableSelectProps {
  options: { label: string; value: string }[]
  value?: string
  onChange: (value: string) => void
  placeholder?: string
  id: string;
  className?: string;
  disabled?: boolean;
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder,
  id,
  className,
  disabled
}: SearchableSelectProps) {
  const [inputValue, setInputValue] = React.useState("")
  const dataListId = `${id}-datalist`;

  // Sincroniza o texto do input com o valor vindo de fora
  // Crucial para limpeza: se o pai passar value="", limpamos o input
  React.useEffect(() => {
    if (!value || value === "") {
      setInputValue("");
    } else {
      const selectedOption = options.find(option => option.value === value);
      if (selectedOption) {
        setInputValue(selectedOption.label);
      }
    }
  }, [value, options]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setInputValue(text);

    // Busca exata para disparar o onChange imediatamente ao selecionar do datalist
    const matchedOption = options.find(o => o.label.toLowerCase() === text.toLowerCase());
    if (matchedOption) {
      onChange(matchedOption.value);
    } else if (text === "") {
      onChange("");
    }
  };

  const handleBlur = () => {
    // Se sair do campo sem seleção válida, o useEffect acima cuidará do reset se o valor for limpo no pai
    if (value) {
      const currentSelected = options.find(o => o.value === value);
      setInputValue(currentSelected?.label || "");
    } else {
        setInputValue("");
    }
  };

  return (
    <div className={cn("relative w-full", className)}>
      <Input
        id={id}
        value={inputValue}
        onChange={handleInputChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        list={dataListId}
        autoComplete="off"
        disabled={disabled}
        className="w-full bg-background"
      />
      <datalist id={dataListId}>
        {options.map((option) => (
          <option key={option.value} value={option.label} />
        ))}
      </datalist>
    </div>
  )
}
