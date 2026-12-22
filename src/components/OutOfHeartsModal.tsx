"use client";

import React, { useState } from "react";
import { Heart, RefreshCw } from "lucide-react";
import { TactileButton } from "@/components/ui/TactileButton";

interface OutOfHeartsModalProps {
  open: boolean;
  onRefilled: () => void;
  onExit: () => void;
}

export function OutOfHeartsModal({
  open,
  onRefilled,
  onExit,
}: OutOfHeartsModalProps) {
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleRefill = async () => {
    setLoading(true);
    try {
      if (navigator.onLine) {
        await fetch("/api/hearts/refill", { method: "POST" });
      }
      onRefilled();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border-2 border-slate-200 bg-white p-7 text-center shadow-2xl animate-bounce-in">
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-coral-50">
          <Heart className="h-11 w-11 fill-coral-500 text-coral-500" />
        </div>
        <h2 className="text-2xl font-black text-slate-800">
          You ran out of hearts!
        </h2>
        <p className="mt-2 text-sm font-semibold text-slate-500">
          No stress—mistakes are how you learn. Refill your hearts with a quick
          practice boost and keep going!
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <TactileButton
            variant="green"
            size="lg"
            fullWidth
            onClick={handleRefill}
            disabled={loading}
          >
            {loading ? (
              <RefreshCw className="h-5 w-5 animate-spin" />
            ) : (
              <Heart className="h-5 w-5 fill-white" />
            )}
            Practice to Refill (+5 Hearts)
          </TactileButton>
          <TactileButton variant="outline" size="md" fullWidth onClick={onExit}>
            Back to Learn Path
          </TactileButton>
        </div>
      </div>
    </div>
  );
}
