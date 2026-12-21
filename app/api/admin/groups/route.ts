import { json } from "@/lib/http";
import {
  HttpError,
  jsonError,
  newId,
  normalizeKeyword,
  requireExistingUserId,
  requireRole,
  requireSessionUser,
} from "@/lib/access";
import { getDb } from "@/lib/db";
import { groupKeywords, groups, groupStudents, groupTeachers, user } from "@/lib/db/schema";
import { withApiRateLimit } from "@/lib/rate-limit";
import type { BatchItem } from "drizzle-orm/batch";
import { asc, eq } from "drizzle-orm";

type CreateGroupBody = {
  name?: string;
  keywords?: string[];
  teacherUserId?: string;
  studentUserId?: string;
};

async function getAdminGroups(request: Request) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

    const db = getDb();
    const groupRows = await db
      .select({
        id: groups.id,
        name: groups.name,
        created_at: groups.created_at,
      })
      .from(groups)
      .orderBy(asc(groups.name));

    const groupsWithDetails = await Promise.all(
      groupRows.map(async (group) => {
        const keywords = await db
          .select({ keyword: groupKeywords.keyword })
          .from(groupKeywords)
          .where(eq(groupKeywords.group_id, group.id))
          .orderBy(asc(groupKeywords.keyword));

        const teachers = await db
          .select({
            id: user.id,
            name: user.name,
            email: user.email,
            image: user.image,
          })
          .from(groupTeachers)
          .innerJoin(user, eq(user.id, groupTeachers.teacher_user_id))
          .where(eq(groupTeachers.group_id, group.id))
          .orderBy(asc(user.name));

        const students = await db
          .select({
            id: user.id,
            name: user.name,
            email: user.email,
            image: user.image,
          })
          .from(groupStudents)
          .innerJoin(user, eq(user.id, groupStudents.student_user_id))
          .where(eq(groupStudents.group_id, group.id))
          .orderBy(asc(user.name));

        return {
          ...group,
          keywords: keywords.map((k) => k.keyword),
          teachers,
          students,
        };
      }),
    );

    return json({ groups: groupsWithDetails });
  } catch (error) {
    return jsonError(error);
  }
}

async function postAdminGroups(request: Request) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

    const body = (await request.json()) as CreateGroupBody;
    const name = body.name?.trim();
    if (!name) {
      return json({ error: "name is required" }, { status: 400 });
    }

    const groupId = newId();
    const keywords = (body.keywords ?? []).map(normalizeKeyword).filter((k) => k.length > 0);
    const uniqueKeywords = [...new Set(keywords)];

    const db = getDb();
    const statements: BatchItem<"sqlite">[] = [
      db.insert(groups).values({ id: groupId, name }),
      ...uniqueKeywords.map((keyword) =>
        db.insert(groupKeywords).values({ group_id: groupId, keyword }),
      ),
    ];

    if (body.teacherUserId) {
      statements.push(
        db.insert(groupTeachers).values({
          group_id: groupId,
          teacher_user_id: body.teacherUserId,
        }),
      );
    }
    if (body.studentUserId) {
      await requireExistingUserId(body.studentUserId);
      statements.push(
        db.insert(groupStudents).values({
          group_id: groupId,
          student_user_id: body.studentUserId,
        }),
      );
    }

    const [first, ...rest] = statements;
    if (!first) {
      throw new HttpError("Failed to create group", 500);
    }
    await db.batch([first, ...rest]);

    return json(
      {
        group: {
          id: groupId,
          name,
          keywords: uniqueKeywords,
          teacherUserId: body.teacherUserId ?? null,
          studentUserId: body.studentUserId ?? null,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getAdminGroups);
export const POST = withApiRateLimit(postAdminGroups);
