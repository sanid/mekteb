"use client";
import { useEffect } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function PrintButton({ label }: { label: string }) {
  useEffect(() => {
    window.print();
  }, []);

  return (
    <Button
      onClick={() => window.print()}
      size="xl"
    >
      <Printer className="h-4 w-4" />
      {label}
    </Button>
  );
}
