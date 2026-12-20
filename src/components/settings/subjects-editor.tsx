"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { Exam, Subject } from "@/db/schema";
import { formatDayMonth } from "@/lib/dates";
import type { ActionResult } from "@/server/planner-actions";
import {
  addExam,
  addSubject,
  deleteExam,
  deleteSubject,
  updateSubject,
} from "@/server/settings-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type SubjectWithExams = Subject & { exams: Exam[] };

function useAction() {
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<ActionResult>, onSuccess?: () => void) =>
    startTransition(async () => {
      const result = await action();
      if (!result.ok) toast.error(result.error);
      else onSuccess?.();
    });
  return [pending, run] as const;
}

export function SubjectsEditor({ subjects }: { subjects: SubjectWithExams[] }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#64748b");
  const [pending, run] = useAction();

  return (
    <div className="grid gap-3">
      {subjects.map((s) => (
        <SubjectCard key={`${s.id}-${s.name}-${s.color}`} subject={s} />
      ))}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addSubject(name, color), () => setName(""));
        }}
      >
        <ColorInput value={color} onChange={setColor} />
        <Input placeholder="New subject" value={name} onChange={(e) => setName(e.target.value)} required />
        <Button type="submit" size="icon" aria-label="Add subject" disabled={pending}>
          <Plus className="size-5" />
        </Button>
      </form>
    </div>
  );
}

function SubjectCard({ subject }: { subject: SubjectWithExams }) {
  const [name, setName] = useState(subject.name);
  const [color, setColor] = useState(subject.color);
  const [examDate, setExamDate] = useState("");
  const [examLabel, setExamLabel] = useState("");
  const [pending, run] = useAction();
  const dirty = name !== subject.name || color !== subject.color;

  return (
    <div className="grid gap-3 rounded-xl border bg-card p-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => updateSubject(subject.id, name, color));
        }}
      >
        <ColorInput value={color} onChange={setColor} />
        <Input aria-label="Subject name" value={name} onChange={(e) => setName(e.target.value)} required />
        {dirty ? (
          <Button type="submit" disabled={pending}>
            Save
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Delete ${subject.name}`}
            disabled={pending}
            onClick={() => {
              if (confirm(`Delete ${subject.name}? Its exams and topics are deleted too.`)) {
                run(() => deleteSubject(subject.id));
              }
            }}
          >
            <Trash2 className="size-5" />
          </Button>
        )}
      </form>

      <ul className="grid gap-1">
        {subject.exams.map((exam) => (
          <li key={exam.id} className="flex items-center gap-2 text-sm">
            <span className="flex-1">
              Exam {formatDayMonth(exam.date)} {exam.date.slice(0, 4)}
              {exam.label && <span className="text-muted-foreground"> · {exam.label}</span>}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Remove exam"
              disabled={pending}
              onClick={() => run(() => deleteExam(exam.id))}
            >
              <X className="size-4" />
            </Button>
          </li>
        ))}
      </ul>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => addExam(subject.id, examDate, examLabel),
            () => {
              setExamDate("");
              setExamLabel("");
            },
          );
        }}
      >
        <Input
          type="date"
          aria-label="Exam date"
          className="w-36 shrink-0"
          value={examDate}
          onChange={(e) => setExamDate(e.target.value)}
          required
        />
        <Input placeholder="Exam label" value={examLabel} onChange={(e) => setExamLabel(e.target.value)} />
        <Button type="submit" variant="outline" size="icon" aria-label="Add exam" disabled={pending}>
          <Plus className="size-5" />
        </Button>
      </form>
    </div>
  );
}

function ColorInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="color"
      aria-label="Colour"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="size-11 shrink-0 cursor-pointer rounded-md border bg-transparent p-1"
    />
  );
}
