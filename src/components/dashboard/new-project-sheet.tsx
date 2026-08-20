"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { PHASES } from "@/lib/constants";

export function NewProjectSheet({ userId }: { userId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phase, setPhase] = useState<string>("prospect");
  const [goalTitle, setGoalTitle] = useState("");
  const [pending, setPending] = useState(false);

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    const supabase = createClient();
    const projectId = crypto.randomUUID();

    const { error } = await supabase.from("projects").insert({
      id: projectId,
      name: name.trim(),
      address: address.trim() || null,
      phase,
      created_by: userId,
    });
    if (error) {
      toast.error("Couldn't create the project — try again.");
      setPending(false);
      return;
    }

    if (goalTitle.trim()) {
      // First goal for a fresh project — safe to set current directly.
      await supabase.from("goals").insert({
        project_id: projectId,
        title: goalTitle.trim(),
        is_current: true,
        sort_order: 1,
        created_by: userId,
      });
    }

    setOpen(false);
    router.push(`/projects/${projectId}`);
    router.refresh();
  }

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <Button size="sm" className="gap-1.5">
          <Plus className="size-4" /> New project
        </Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader className="text-left">
          <DrawerTitle>New project</DrawerTitle>
        </DrawerHeader>
        <form onSubmit={create} className="space-y-4 px-4 pb-8">
          <div className="space-y-1.5">
            <Label htmlFor="np-name">Name</Label>
            <Input
              id="np-name"
              required
              autoFocus
              placeholder="e.g. 2151 SC 61"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-12"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="np-address">Address / location</Label>
            <Input
              id="np-address"
              placeholder="Optional"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="h-12"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Phase</Label>
            <Select value={phase} onValueChange={setPhase}>
              <SelectTrigger className="!h-12 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PHASES.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="np-goal">Current goal</Label>
            <Input
              id="np-goal"
              placeholder='e.g. "Get under contract" (optional)'
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              className="h-12"
            />
          </div>
          <Button type="submit" className="h-12 w-full" disabled={pending || !name.trim()}>
            {pending ? "Creating…" : "Create project"}
          </Button>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
