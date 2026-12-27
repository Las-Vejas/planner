"use client";

import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type { Exam, Subject } from "@/db/schema";
import { formatDayMonth } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { addExam, addSubject, deleteExam, deleteSubject, updateSubject } from "@/server/settings-actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { BUTTON, CONTROL, EditRow, Field, useAction } from "./parts";

type SubjectWithExams = Subject & { exams: Exam[] };

const examDay = (date: string) => `${formatDayMonth(date)} ${date.slice(0, 4)}`;

export function SubjectsEditor({ subjects, today }: { subjects: SubjectWithExams[]; today: string }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#64748b");
  const [pending, run] = useAction();

  return (
    <>
      <ul>
        {subjects.map((s) => (
          <SubjectRow key={s.id} subject={s} today={today} />
        ))}
      </ul>
      <form
        className="flex gap-2 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addSubject(name, color), () => setName(""));
        }}
      >
        <ColorInput value={color} onChange={setColor} />
        <Input
          className={CONTROL}
          aria-label="New subject"
          placeholder="New subject"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <Button type="submit" variant="outline" className={BUTTON} disabled={pending}>
          <Plus aria-hidden />
          Add subject
        </Button>
      </form>
    </>
  );
}

function SubjectRow({ subject, today }: { subject: SubjectWithExams; today: string }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<{ name: string; color: string } | null>(null);
  const [examDate, setExamDate] = useState("");
  const [examLabel, setExamLabel] = useState("");
  const [pending, run] = useAction();
  const { name, color } = draft ?? subject;
  const dirty = name !== subject.name || color !== subject.color;

  return (
    <EditRow
      icon={
        <span aria-hidden className="grid size-[18px] flex-none place-items-center">
          <span className="size-3 rounded-full" style={{ backgroundColor: color }} />
        </span>
      }
      title={subject.name}
      detail={dirty && !open ? "Changes not saved" : examSummary(subject.exams, today)}
      open={open}
      onToggle={() => setOpen(!open)}
    >
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => updateSubject(subject.id, name, color), () => setDraft(null));
        }}
      >
        <Field label="Colour">
          <ColorInput value={color} onChange={(c) => setDraft({ name, color: c })} />
        </Field>
        <Field label="Name" className="flex-1">
          <Input
            className={cn(CONTROL, "text-field-ink")}
            value={name}
            onChange={(e) => setDraft({ name: e.target.value, color })}
            required
          />
        </Field>
        {dirty && (
          <Button type="submit" className={BUTTON} disabled={pending}>
            Save
          </Button>
        )}
      </form>

      <div>
        <h3 className="text-[15px] font-[550]">Exams</h3>
        <ul className="mb-3">
          {subject.exams.map((exam) => (
            <li key={exam.id} className="flex min-h-11 items-center gap-2 border-b border-field-line text-[15px]">
              <span className="min-w-0 flex-1 py-2 break-words">
                {examDay(exam.date)}
                {exam.label && <span className="text-field-muted">, {exam.label}</span>}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="text-field-muted"
                aria-label={`Remove exam on ${examDay(exam.date)}`}
                disabled={pending}
                onClick={() => run(() => deleteExam(exam.id))}
              >
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
        <form
          className="grid grid-cols-[9.5rem_minmax(0,1fr)] items-end gap-2 @md:grid-cols-[9.5rem_minmax(0,1fr)_auto]"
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
          <Field label="Date">
            <Input
              type="date"
              className={cn(CONTROL, "text-field-ink")}
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              required
            />
          </Field>
          <Field label="Name (optional)">
            <Input
              className={cn(CONTROL, "text-field-ink")}
              value={examLabel}
              onChange={(e) => setExamLabel(e.target.value)}
            />
          </Field>
          <Button type="submit" variant="outline" className={cn(BUTTON, "@max-md:col-span-2")} disabled={pending}>
            <Plus aria-hidden />
            Add exam
          </Button>
        </form>
      </div>

      <Dialog>
        <DialogTrigger asChild>
          <Button variant="ghost" className={cn(BUTTON, "-ml-3 justify-self-start text-field-muted")} disabled={pending}>
            <Trash2 aria-hidden />
            Delete subject
          </Button>
        </DialogTrigger>
        <DialogContent showCloseButton={false}>
          <DialogHeader className="text-left">
            <DialogTitle className="leading-snug break-words">Delete {subject.name}?</DialogTitle>
            <DialogDescription className="text-[15px]">
              Its exams and topics are deleted too. Blocks you have already planned stay, but lose their subject.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" className={BUTTON}>
                Cancel
              </Button>
            </DialogClose>
            <DialogClose asChild>
              <Button variant="destructive" className={BUTTON} onClick={() => run(() => deleteSubject(subject.id))}>
                Delete subject
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </EditRow>
  );
}

function examSummary(exams: Exam[], today: string) {
  if (exams.length === 0) return "No exams yet";
  const count = exams.length === 1 ? "1 exam" : `${exams.length} exams`;
  const next = exams.find((e) => e.date >= today);
  return next ? `${count}, next on ${examDay(next.date)}` : `${count}, all done`;
}

function ColorInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="color"
      aria-label="Colour"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="size-11 shrink-0 cursor-pointer rounded-field-control border border-input bg-transparent p-1.5 [&::-webkit-color-swatch]:rounded-lg [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
    />
  );
}
