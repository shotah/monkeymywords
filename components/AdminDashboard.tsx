"use client";

import { useCallback, useEffect, useState, type SubmitEvent } from "react";
import Link from "next/link";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { GeneratedPasswordNotice } from "@/components/GeneratedPasswordNotice";
import { DashboardAppsCard } from "@/components/DashboardAppsCard";
import { useLanguage } from "@/components/LanguageProvider";
import { UserAvatar } from "@/components/UserAvatar";
import { fetchJson } from "@/lib/fetch-json";

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  banned: number | null;
  superAdmin?: boolean;
  image: string | null;
};

type GroupMember = {
  id: string;
  name: string;
  email: string;
  image: string | null;
};

type GroupRow = {
  id: string;
  name: string;
  keywords: string[];
  teachers: GroupMember[];
  students: GroupMember[];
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
  const [learnerGroupId, setLearnerGroupId] = useState("");
  const [learnerUserId, setLearnerUserId] = useState("");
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

  function onUserImageChanged(userId: string, image: string | null) {
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, image } : u)));
    setGroups((prev) =>
      prev.map((g) => ({
        ...g,
        teachers: g.teachers.map((t) => (t.id === userId ? { ...t, image } : t)),
        students: g.students.map((s) => (s.id === userId ? { ...s, image } : s)),
      })),
    );
  }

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

  async function onAddLearner(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!learnerGroupId || !learnerUserId) return;
    setMessage(null);
    const res = await fetchJson(`/api/admin/groups/${learnerGroupId}/students`, {
      method: "POST",
      body: JSON.stringify({ userId: learnerUserId }),
    });
    if (res.error) setMessage(res.error);
    else {
      setLearnerGroupId("");
      setLearnerUserId("");
      void loadAll();
    }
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

  async function onDeleteUser(userId: string) {
    if (!window.confirm(t("admin.confirmDeleteUser"))) return;
    setMessage(null);
    const res = await fetchJson(`/api/admin/users/${userId}`, {
      method: "DELETE",
    });
    if (res.error) setMessage(res.error);
    else void loadAll();
  }

  async function onDeleteGroup(groupId: string) {
    if (!window.confirm(t("admin.confirmDeleteGroup"))) return;
    setMessage(null);
    const res = await fetchJson(`/api/admin/groups/${groupId}`, {
      method: "DELETE",
    });
    if (res.error) setMessage(res.error);
    else void loadAll();
  }

  async function onDeleteCategory(categoryId: string) {
    if (!window.confirm(t("admin.confirmDeleteCategory"))) return;
    setMessage(null);
    const res = await fetchJson(`/api/admin/categories/${categoryId}`, {
      method: "DELETE",
    });
    if (res.error) setMessage(res.error);
    else void loadAll();
  }

  async function onRemoveStudentFromGroup(groupId: string, studentUserId: string) {
    if (!window.confirm(t("admin.confirmRemoveStudentFromGroup"))) return;
    setMessage(null);
    const res = await fetchJson(`/api/admin/groups/${groupId}/students/${studentUserId}`, {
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

      <p>
        <Link className="text-sm font-medium text-mmw-accent-text hover:underline" href="/progress">
          {t("admin.ownProgress")}
        </Link>
      </p>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold" data-screenshot="admin-users">
          {t("admin.usersHeading")}
        </h2>
        {users.length === 0 ? (
          <p className="text-sm text-mmw-muted">{t("common.noData")}</p>
        ) : (
          <ul className="divide-y divide-mmw-border rounded-lg border border-mmw-border bg-mmw-surface text-sm">
            {users.map((u) => {
              const isBanned = Boolean(u.banned);
              const isSelf = u.id === currentUserId;
              const isSuperAdmin = Boolean(u.superAdmin);
              return (
                <li
                  className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
                  key={u.id}
                >
                  <UserAvatar
                    canUpload
                    onChanged={(image) => onUserImageChanged(u.id, image)}
                    user={{ id: u.id, name: u.name, image: u.image }}
                  />
                  <span className="min-w-0 break-words font-medium">{u.name}</span>
                  <span className="min-w-0 break-all text-mmw-muted">{u.email}</span>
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
                  <Link
                    className="text-sm font-medium text-mmw-accent-text hover:underline"
                    href={`/progress/${u.id}`}
                  >
                    {t("admin.viewProgress")}
                  </Link>
                  {isSelf || isSuperAdmin ? null : (
                    <>
                      {isBanned ? (
                        <button
                          className="text-sm font-medium text-mmw-accent-text hover:underline"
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
                      <button
                        className="text-sm font-medium text-red-700 hover:underline dark:text-red-400"
                        onClick={() => void onDeleteUser(u.id)}
                        type="button"
                      >
                        {t("common.delete")}
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-4 sm:p-5">
        <h2 className="mb-4 text-lg font-semibold">{t("admin.createUserHeading")}</h2>
        {generatedPassword ? (
          <div className="mb-4">
            <GeneratedPasswordNotice password={generatedPassword} />
          </div>
        ) : null}
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => void onCreateUser(e)}>
          <input
            className="w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setUserName(e.target.value)}
            placeholder={t("common.name")}
            required
            value={userName}
          />
          <input
            className="w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setUserEmail(e.target.value)}
            placeholder={t("common.email")}
            required
            type="email"
            value={userEmail}
          />
          <select
            className="w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setUserRole(e.target.value as "admin" | "teacher" | "student")}
            value={userRole}
          >
            <option value="admin">{t("common.roleAdmin")}</option>
            <option value="teacher">{t("common.roleTeacher")}</option>
            <option value="student">{t("common.roleStudent")}</option>
          </select>
          <button
            className="min-h-11 w-full rounded-md bg-mmw-accent px-4 py-2 text-sm font-semibold text-mmw-accent-fg hover:bg-mmw-accent-hover sm:col-span-2"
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
                <p className="break-words font-semibold">{g.name}</p>
                <p className="mt-1 break-words text-mmw-muted">
                  {t("common.keywords")}: {g.keywords.join(", ") || "—"}
                </p>
                <div className="mt-2">
                  <p className="text-mmw-muted">{t("common.teacher")}</p>
                  {g.teachers.length === 0 ? (
                    <p className="text-mmw-muted">—</p>
                  ) : (
                    <ul className="mt-1 space-y-2">
                      {g.teachers.map((teacher) => (
                        <li
                          className="flex flex-wrap items-center gap-x-3 gap-y-1"
                          key={teacher.id}
                        >
                          <UserAvatar
                            canUpload
                            onChanged={(image) => onUserImageChanged(teacher.id, image)}
                            user={{
                              id: teacher.id,
                              name: teacher.name,
                              image: teacher.image,
                            }}
                          />
                          <span className="min-w-0 break-words">
                            {teacher.name}{" "}
                            <span className="break-all text-mmw-muted">({teacher.email})</span>
                          </span>
                          <Link
                            className="text-sm font-medium text-mmw-accent-text hover:underline"
                            href={`/progress/${teacher.id}`}
                          >
                            {t("admin.viewProgress")}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="mt-2">
                  <p className="text-mmw-muted">{t("common.students")}</p>
                  {g.students.length === 0 ? (
                    <p className="text-mmw-muted">—</p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {g.students.map((student) => (
                        <li
                          className="flex flex-wrap items-center gap-x-3 gap-y-1"
                          key={student.id}
                        >
                          <UserAvatar
                            canUpload
                            onChanged={(image) => onUserImageChanged(student.id, image)}
                            user={{
                              id: student.id,
                              name: student.name,
                              image: student.image,
                            }}
                          />
                          <span className="min-w-0 break-words">
                            {student.name}{" "}
                            <span className="break-all text-mmw-muted">({student.email})</span>
                          </span>
                          <Link
                            className="text-sm font-medium text-mmw-accent-text hover:underline"
                            href={`/progress/${student.id}`}
                          >
                            {t("admin.viewProgress")}
                          </Link>
                          <button
                            className="text-sm font-medium text-red-700 hover:underline dark:text-red-400"
                            onClick={() => void onRemoveStudentFromGroup(g.id, student.id)}
                            type="button"
                          >
                            {t("common.remove")}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <button
                  className="mt-3 text-sm font-medium text-red-700 hover:underline dark:text-red-400"
                  onClick={() => void onDeleteGroup(g.id)}
                  type="button"
                >
                  {t("common.delete")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-5">
        <h2 className="mb-4 text-lg font-semibold">{t("admin.createGroupHeading")}</h2>
        <form className="grid gap-3" onSubmit={(e) => void onCreateGroup(e)}>
          <input
            className="w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setGroupName(e.target.value)}
            placeholder={t("admin.groupName")}
            required
            value={groupName}
          />
          <input
            className="w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setGroupKeywords(e.target.value)}
            placeholder={t("common.keywordsHint")}
            value={groupKeywords}
          />
          <select
            className="w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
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
            className="min-h-11 w-full rounded-md bg-mmw-accent px-4 py-2 text-sm font-semibold text-mmw-accent-fg hover:bg-mmw-accent-hover"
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
            className="w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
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
            className="w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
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
            className="min-h-11 w-full rounded-md bg-mmw-fg px-4 py-2 text-sm font-semibold text-mmw-bg hover:opacity-90 sm:col-span-2"
            type="submit"
          >
            {t("common.assign")}
          </button>
        </form>
      </section>

      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-5">
        <h2 className="mb-4 text-lg font-semibold">{t("admin.addLearnerHeading")}</h2>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => void onAddLearner(e)}>
          <select
            className="w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setLearnerGroupId(e.target.value)}
            required
            value={learnerGroupId}
          >
            <option value="">{t("admin.selectGroup")}</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <select
            className="w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setLearnerUserId(e.target.value)}
            required
            value={learnerUserId}
          >
            <option value="">{t("admin.selectUser")}</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.email})
              </option>
            ))}
          </select>
          <button
            className="min-h-11 w-full rounded-md bg-mmw-fg px-4 py-2 text-sm font-semibold text-mmw-bg hover:opacity-90 sm:col-span-2"
            type="submit"
          >
            {t("admin.addLearnerSubmit")}
          </button>
        </form>
      </section>

      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-5">
        <h2 className="mb-4 text-lg font-semibold">{t("admin.setKeywordsHeading")}</h2>
        <form className="grid gap-3" onSubmit={(e) => void onSetKeywords(e)}>
          <select
            className="w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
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
            className="w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setKeywordText(e.target.value)}
            placeholder={t("common.keywordsHint")}
            value={keywordText}
          />
          <button
            className="min-h-11 w-full rounded-md bg-mmw-fg px-4 py-2 text-sm font-semibold text-mmw-bg hover:opacity-90"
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
              <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3" key={c.id}>
                <span>{c.name}</span>
                <button
                  className="text-sm font-medium text-red-700 hover:underline dark:text-red-400"
                  onClick={() => void onDeleteCategory(c.id)}
                  type="button"
                >
                  {t("common.delete")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-mmw-border bg-mmw-surface p-5">
        <h2 className="mb-4 text-lg font-semibold">{t("admin.createCategoryHeading")}</h2>
        <form className="flex flex-wrap gap-3" onSubmit={(e) => void onCreateCategory(e)}>
          <input
            className="min-w-0 w-full max-w-full flex-1 rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setCategoryName(e.target.value)}
            placeholder={t("admin.categoryName")}
            required
            value={categoryName}
          />
          <button
            className="min-h-11 rounded-md bg-mmw-accent px-4 py-2 text-sm font-semibold text-mmw-accent-fg hover:bg-mmw-accent-hover"
            type="submit"
          >
            {t("admin.createCategorySubmit")}
          </button>
        </form>
      </section>

      <button
        className="text-sm font-medium text-mmw-accent-text hover:underline"
        onClick={() => void loadAll()}
        type="button"
      >
        {t("common.refresh")}
      </button>
    </div>
  );
}
