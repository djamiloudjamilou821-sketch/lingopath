"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Course } from "@/types/database";
import { cn } from "@/lib/utils";

interface CourseSwitcherProps {
  courses: Course[];
  activeCourseId: string | null;
  onCourseChanged?: (course: Course) => void;
}

export function CourseSwitcher({
  courses,
  activeCourseId,
  onCourseChanged,
}: CourseSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(activeCourseId);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    setSelectedId(activeCourseId);
  }, [activeCourseId]);

  const activeCourse =
    courses.find((c) => c.id === selectedId) || courses[0] || null;

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const handleSelect = async (course: Course) => {
    setOpen(false);
    setErrorMsg(null);
    if (course.id === selectedId) return;

    const prevId = selectedId;
    setSelectedId(course.id);
    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setErrorMsg("Please sign in again.");
        setSelectedId(prevId);
        return;
      }

      const { error } = await supabase
        .from("profiles")
        .update({ active_course_id: course.id })
        .eq("id", user.id);

      if (error) {
        setErrorMsg(error.message);
        setSelectedId(prevId);
        return;
      }

      onCourseChanged?.(course);
      router.refresh();
      // Hard navigation ensures Server Component reloads the new course immediately
      window.location.href = "/learn";
    } catch {
      setErrorMsg("Could not switch course.");
      setSelectedId(prevId);
    } finally {
      setSaving(false);
    }
  };

  if (!activeCourse) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={saving}
        className="tactile-press flex items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-3 py-1.5 text-sm font-extrabold text-slate-700 shadow-tactile-card hover:bg-slate-50"
        aria-label="Switch language course"
      >
        <span className="text-xl leading-none">{activeCourse.flag_emoji}</span>
        <span>{saving ? "Switching..." : activeCourse.name}</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-slate-400 transition-transform",
            open && "rotate-180"
          )}
        />
      </button>

      {errorMsg && (
        <p className="absolute left-0 top-full mt-1 whitespace-nowrap rounded-lg bg-coral-50 px-2 py-1 text-xs font-bold text-coral-600">
          {errorMsg}
        </p>
      )}

      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-60 rounded-2xl border-2 border-slate-200 bg-white p-2 shadow-xl animate-bounce-in">
          <p className="px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            My Courses ({courses.length})
          </p>
          <div className="space-y-1">
            {courses.map((course) => {
              const isSelected = course.id === activeCourse.id;
              return (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => handleSelect(course)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-bold transition-colors",
                    isSelected
                      ? "bg-sky-50 text-sky-600"
                      : "text-slate-700 hover:bg-slate-100"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <span className="text-xl">{course.flag_emoji}</span>
                    <span>{course.name}</span>
                  </span>
                  {isSelected && <Check className="h-4 w-4 text-sky-500" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}