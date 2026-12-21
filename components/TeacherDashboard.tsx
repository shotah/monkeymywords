"use client";

import { useCallback, useEffect, useMemo, useState, type SubmitEvent } from "react";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { GeneratedPasswordNotice } from "@/components/GeneratedPasswordNotice";
import { DashboardAppsCard } from "@/components/DashboardAppsCard";
import { useLanguage } from "@/components/LanguageProvider";
import { fetchJson } from "@/lib/fetch-json";

type GroupRow = {
  id: string;
  name: string;
  keywords: string[];
  students: { id: string; name: string; email: string }[];
};

type CategoryRow = { id: string; name: string };

export function TeacherDashboard() {
  const { t } = useLanguage();
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const [addGroupId, setAddGroupId] = useState("");
  const [studentUserId, setStudentUserId] = useState("");
  const [studentName, setStudentName] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null);

  const [assignStudentId, setAssignStudentId] = useState("");
  const [assignCategoryId, setAssignCategoryId] = useState("");

  const studentsInGroups = useMemo(() => {
    const map = new Map<string, { id: string; name: string; email: string }>();
    for (const g of groups) {
      for (const s of g.students) {
        map.set(s.id, s);
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [groups]);

  const fetchAll = useCallback(async () => {
    return Promise.all([
      fetchJson<{ groups: GroupRow[] }>("/api/teacher/groups"),
      fetchJson<{ categories: CategoryRow[] }>("/api/teacher/categories"),
    ]);
  }, []);

  const applyFetched = useCallback(
    (results: Awaited<ReturnType<typeof fetchAll>>) => {
      const [g, c] = results;
      if (g.error || c.error) {
        setMessage(t("common.errorGeneric"));
      } else {
        setGroups(g.data?.groups ?? []);
        setCategories(c.data?.categories ?? []);
      }
      setLoading(false);
    },
    [t],
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    applyFetched(await fetchAll());
  }, [applyFetched, fetchAll]);

  useEffect(() => {
    let cancelled = false;
    void fetchAll().then((results) => {
      if (!cancelled) applyFetched(results);
    });
    return () => {
      cancelled = true;
    };
  }, [applyFetched, fetchAll]);

  async function onAddStudent(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!addGroupId) return;
    setMessage(null);
    const body = studentUserId.trim()
      ? { studentUserId: studentUserId.trim() }
      : {
          email: studentEmail,
          name: studentName,
        };
    const res = await fetchJson<{ password?: string }>(
      `/api/teacher/groups/${addGroupId}/students`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    );
    if (res.error) setMessage(res.error);
    else {
      setStudentUserId("");
      setStudentName("");
      setStudentEmail("");
      setGeneratedPassword(res.data?.password ?? null);
      void loadAll();
    }
  }

  async function onAssignCategory(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!assignStudentId || !assignCategoryId) return;
    setMessage(null);
    const res = await fetchJson(`/api/teacher/students/${assignStudentId}/categories`, {
      method: "POST",
      body: JSON.stringify({ categoryId: assignCategoryId }),
    });
    if (res.error) setMessage(res.error);
    else setMessage(null);
  }

  if (loading) {
    return <p className="text-mmw-muted">{t("common.loading")}</p>;
  }

  return (
    <div className="space-y-10">
      <ChangePasswordForm />

      {message ? (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          {message}
        </p>
      ) : null}

      <DashboardAppsCard />

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t("teacher.groupsHeading")}</h2>
        {groups.length === 0 ? (
          <p className="text-sm text-mmw-muted">{t("common.noData")}</p>
        ) : (
          <ul className="space-y-3">
            {groups.map((g) => (
              <li
                className="rounded-lg border border-mmw-border bg-mmw-surface p-4 text-sm"
                key={g.id}
              >
                <p className="font-semibold">{g.name}</p>
                <p className="mt-1 text-mmw-muted">
                  {t("common.keywords")}: {g.keywords.join(", ") || "—"}
                </p>
                <p className="mt-1 text-mmw-muted">
                  {t("common.students")}: {g.students.map((s) => s.name).join(", ") || "—"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-5">
        <h2 className="mb-2 text-lg font-semibold">{t("teacher.addStudentHeading")}</h2>
        <p className="mb-4 text-sm text-mmw-muted">{t("teacher.newStudentHint")}</p>
        {generatedPassword ? (
          <div className="mb-4">
            <GeneratedPasswordNotice password={generatedPassword} />
          </div>
        ) : null}
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => void onAddStudent(e)}>
          <select
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg sm:col-span-2"
            onChange={(e) => setAddGroupId(e.target.value)}
            required
            value={addGroupId}
          >
            <option value="">{t("teacher.selectGroup")}</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <input
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg sm:col-span-2"
            onChange={(e) => setStudentUserId(e.target.value)}
            placeholder={t("teacher.studentUserId")}
            value={studentUserId}
          />
          <input
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setStudentName(e.target.value)}
            placeholder={t("common.name")}
            value={studentName}
          />
          <input
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setStudentEmail(e.target.value)}
            placeholder={t("common.email")}
            type="email"
            value={studentEmail}
          />
          <button
            className="rounded-md bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 sm:col-span-2"
            type="submit"
          >
            {t("teacher.addStudentSubmit")}
          </button>
        </form>
      </section>

      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-5">
        <h2 className="mb-4 text-lg font-semibold">{t("teacher.assignCategoryHeading")}</h2>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => void onAssignCategory(e)}>
          <select
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setAssignStudentId(e.target.value)}
            required
            value={assignStudentId}
          >
            <option value="">{t("teacher.selectStudent")}</option>
            {studentsInGroups.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setAssignCategoryId(e.target.value)}
            required
            value={assignCategoryId}
          >
            <option value="">{t("teacher.selectCategory")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            className="rounded-md bg-mmw-fg px-4 py-2 text-sm font-semibold text-mmw-bg hover:opacity-90 sm:col-span-2"
            type="submit"
          >
            {t("teacher.assignCategorySubmit")}
          </button>
        </form>
      </section>

      <button
        className="text-sm font-medium text-orange-700 hover:underline"
        onClick={() => void loadAll()}
        type="button"
      >
        {t("common.refresh")}
      </button>
    </div>
  );
}
