"use client";

import { useCallback, useEffect, useState, type SubmitEvent } from "react";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { GeneratedPasswordNotice } from "@/components/GeneratedPasswordNotice";
import { DashboardAppsCard } from "@/components/DashboardAppsCard";
import { useLanguage } from "@/components/LanguageProvider";
import { fetchJson } from "@/lib/fetch-json";

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  banned: number | null;
  superAdmin?: boolean;
};

type GroupRow = {
  id: string;
  name: string;
  keywords: string[];
  teachers: { id: string; name: string; email: string }[];
  students: { id: string; name: string; email: string }[];
};

type CategoryRow = { id: string; name: string };

function parseKeywords(raw: string): string[] {
  return raw
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
}

export function AdminDashboard({ currentUserId }: { currentUserId: string }) {
  const { t } = useLanguage();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const [userEmail, setUserEmail] = useState("");
  const [userName, setUserName] = useState("");
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<"admin" | "teacher" | "student">("teacher");

  const [groupName, setGroupName] = useState("");
  const [groupKeywords, setGroupKeywords] = useState("");
  const [groupTeacherId, setGroupTeacherId] = useState("");

  const [assignGroupId, setAssignGroupId] = useState("");
  const [assignTeacherId, setAssignTeacherId] = useState("");
  const [keywordGroupId, setKeywordGroupId] = useState("");
  const [keywordText, setKeywordText] = useState("");

  const [categoryName, setCategoryName] = useState("");

  const fetchAll = useCallback(async () => {
    return Promise.all([
      fetchJson<{ users: UserRow[] }>("/api/admin/users"),
      fetchJson<{ groups: GroupRow[] }>("/api/admin/groups"),
      fetchJson<{ categories: CategoryRow[] }>("/api/admin/categories"),
    ]);
  }, []);

  const applyFetched = useCallback(
    (results: Awaited<ReturnType<typeof fetchAll>>) => {
      const [u, g, c] = results;
      if (u.error || g.error || c.error) {
        setMessage(t("common.errorGeneric"));
      } else {
        setUsers(u.data?.users ?? []);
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

  const teachers = users.filter((u) => u.role?.includes("teacher"));

  async function onCreateUser(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const res = await fetchJson<{ user: UserRow; password: string }>("/api/admin/users", {
      method: "POST",
      body: JSON.stringify({
        email: userEmail,
        name: userName,
        role: userRole,
      }),
    });
    if (res.error) {
      setMessage(res.error);
      return;
    }
    setUserEmail("");
    setUserName("");
    setGeneratedPassword(res.data?.password ?? null);
    void loadAll();
  }

  async function onCreateGroup(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const res = await fetchJson("/api/admin/groups", {
      method: "POST",
      body: JSON.stringify({
        name: groupName,
        keywords: parseKeywords(groupKeywords),
        teacherUserId: groupTeacherId || undefined,
      }),
    });
    if (res.error) {
      setMessage(res.error);
      return;
    }
    setGroupName("");
    setGroupKeywords("");
    setGroupTeacherId("");
    void loadAll();
  }

  async function onAssignTeacher(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!assignGroupId || !assignTeacherId) return;
    setMessage(null);
    const res = await fetchJson(`/api/admin/groups/${assignGroupId}/teacher`, {
      method: "PUT",
      body: JSON.stringify({ teacherUserId: assignTeacherId }),
    });
    if (res.error) setMessage(res.error);
    else void loadAll();
  }

  async function onSetKeywords(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!keywordGroupId) return;
    setMessage(null);
    const res = await fetchJson(`/api/admin/groups/${keywordGroupId}/keywords`, {
      method: "PUT",
      body: JSON.stringify({ keywords: parseKeywords(keywordText) }),
    });
    if (res.error) setMessage(res.error);
    else void loadAll();
  }

  async function onBanUser(userId: string) {
    setMessage(null);
    const res = await fetchJson(`/api/admin/users/${userId}/ban`, {
      method: "POST",
    });
    if (res.error) setMessage(res.error);
    else void loadAll();
  }

  async function onUnbanUser(userId: string) {
    setMessage(null);
    const res = await fetchJson(`/api/admin/users/${userId}/ban`, {
      method: "DELETE",
    });
    if (res.error) setMessage(res.error);
    else void loadAll();
  }

  async function onCreateCategory(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const res = await fetchJson("/api/admin/categories", {
      method: "POST",
      body: JSON.stringify({ name: categoryName }),
    });
    if (res.error) setMessage(res.error);
    else {
      setCategoryName("");
      void loadAll();
    }
  }

  if (loading) {
    return <p className="text-mmw-muted">{t("common.loading")}</p>;
  }

  return (
    <div className="space-y-10">
      <ChangePasswordForm />

      {message ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {message}
        </p>
      ) : null}

      <DashboardAppsCard />

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t("admin.usersHeading")}</h2>
        {users.length === 0 ? (
          <p className="text-sm text-mmw-muted">{t("common.noData")}</p>
        ) : (
          <ul className="divide-y divide-mmw-border rounded-lg border border-mmw-border bg-mmw-surface text-sm">
            {users.map((u) => {
              const isBanned = Boolean(u.banned);
              const isSelf = u.id === currentUserId;
              const isSuperAdmin = Boolean(u.superAdmin);
              return (
                <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3" key={u.id}>
                  <span className="font-medium">{u.name}</span>
                  <span className="text-mmw-muted">{u.email}</span>
                  <span className="text-mmw-muted">{u.role ?? "—"}</span>
                  {isSuperAdmin ? (
                    <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-950 dark:bg-amber-950 dark:text-amber-200">
                      {t("admin.superAdminBadge")}
                    </span>
                  ) : null}
                  {isBanned ? (
                    <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-900 dark:bg-red-950 dark:text-red-200">
                      {t("admin.userBannedBadge")}
                    </span>
                  ) : null}
                  {isSelf || isSuperAdmin ? null : isBanned ? (
                    <button
                      className="text-sm font-medium text-orange-700 hover:underline"
                      onClick={() => void onUnbanUser(u.id)}
                      type="button"
                    >
                      {t("admin.unbanUser")}
                    </button>
                  ) : (
                    <button
                      className="text-sm font-medium text-red-700 hover:underline dark:text-red-400"
                      onClick={() => void onBanUser(u.id)}
                      type="button"
                    >
                      {t("admin.banUser")}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-5">
        <h2 className="mb-4 text-lg font-semibold">{t("admin.createUserHeading")}</h2>
        {generatedPassword ? (
          <div className="mb-4">
            <GeneratedPasswordNotice password={generatedPassword} />
          </div>
        ) : null}
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => void onCreateUser(e)}>
          <input
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setUserName(e.target.value)}
            placeholder={t("common.name")}
            required
            value={userName}
          />
          <input
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setUserEmail(e.target.value)}
            placeholder={t("common.email")}
            required
            type="email"
            value={userEmail}
          />
          <select
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setUserRole(e.target.value as "admin" | "teacher" | "student")}
            value={userRole}
          >
            <option value="admin">{t("common.roleAdmin")}</option>
            <option value="teacher">{t("common.roleTeacher")}</option>
            <option value="student">{t("common.roleStudent")}</option>
          </select>
          <button
            className="rounded-md bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 sm:col-span-2"
            type="submit"
          >
            {t("admin.createUserSubmit")}
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t("admin.groupsHeading")}</h2>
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
                  {t("common.teacher")}: {g.teachers.map((x) => x.name).join(", ") || "—"}
                </p>
                <p className="mt-1 text-mmw-muted">
                  {t("common.students")}: {g.students.map((x) => x.name).join(", ") || "—"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-5">
        <h2 className="mb-4 text-lg font-semibold">{t("admin.createGroupHeading")}</h2>
        <form className="grid gap-3" onSubmit={(e) => void onCreateGroup(e)}>
          <input
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setGroupName(e.target.value)}
            placeholder={t("admin.groupName")}
            required
            value={groupName}
          />
          <input
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setGroupKeywords(e.target.value)}
            placeholder={t("common.keywordsHint")}
            value={groupKeywords}
          />
          <select
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setGroupTeacherId(e.target.value)}
            value={groupTeacherId}
          >
            <option value="">{t("admin.selectTeacher")}</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.name}
              </option>
            ))}
          </select>
          <button
            className="rounded-md bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
            type="submit"
          >
            {t("admin.createGroupSubmit")}
          </button>
        </form>
      </section>

      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-5">
        <h2 className="mb-4 text-lg font-semibold">{t("admin.assignTeacherHeading")}</h2>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => void onAssignTeacher(e)}>
          <select
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setAssignGroupId(e.target.value)}
            required
            value={assignGroupId}
          >
            <option value="">{t("admin.selectGroup")}</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <select
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setAssignTeacherId(e.target.value)}
            required
            value={assignTeacherId}
          >
            <option value="">{t("admin.selectTeacher")}</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.name}
              </option>
            ))}
          </select>
          <button
            className="rounded-md bg-mmw-fg px-4 py-2 text-sm font-semibold text-mmw-bg hover:opacity-90 sm:col-span-2"
            type="submit"
          >
            {t("common.assign")}
          </button>
        </form>
      </section>

      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-5">
        <h2 className="mb-4 text-lg font-semibold">{t("admin.setKeywordsHeading")}</h2>
        <form className="grid gap-3" onSubmit={(e) => void onSetKeywords(e)}>
          <select
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => {
              setKeywordGroupId(e.target.value);
              const g = groups.find((x) => x.id === e.target.value);
              setKeywordText(g?.keywords.join(", ") ?? "");
            }}
            required
            value={keywordGroupId}
          >
            <option value="">{t("admin.selectGroup")}</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <input
            className="rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setKeywordText(e.target.value)}
            placeholder={t("common.keywordsHint")}
            value={keywordText}
          />
          <button
            className="rounded-md bg-mmw-fg px-4 py-2 text-sm font-semibold text-mmw-bg hover:opacity-90"
            type="submit"
          >
            {t("common.save")}
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t("admin.categoriesHeading")}</h2>
        {categories.length === 0 ? (
          <p className="text-sm text-mmw-muted">{t("common.noData")}</p>
        ) : (
          <ul className="divide-y divide-mmw-border rounded-lg border border-mmw-border bg-mmw-surface text-sm">
            {categories.map((c) => (
              <li className="px-4 py-3" key={c.id}>
                {c.name}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-5">
        <h2 className="mb-4 text-lg font-semibold">{t("admin.createCategoryHeading")}</h2>
        <form className="flex flex-wrap gap-3" onSubmit={(e) => void onCreateCategory(e)}>
          <input
            className="min-w-[12rem] flex-1 rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setCategoryName(e.target.value)}
            placeholder={t("admin.categoryName")}
            required
            value={categoryName}
          />
          <button
            className="rounded-md bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
            type="submit"
          >
            {t("admin.createCategorySubmit")}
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
