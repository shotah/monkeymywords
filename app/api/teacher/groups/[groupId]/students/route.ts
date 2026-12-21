import { json } from "@/lib/http";
import { createAppUserWithGeneratedPassword } from "@/lib/create-app-user";
import {
  HttpError,
  jsonError,
  requireExistingStudentUserId,
  requireRole,
  requireSessionUser,
  requireTeacherGroup,
} from "@/lib/access";
import { getDb } from "@/lib/db";
import { groupStudents } from "@/lib/db/schema";
import { withApiRateLimit } from "@/lib/rate-limit";

type AddStudentBody = {
  email?: string;
  password?: string;
  name?: string;
  studentUserId?: string;
};

async function postGroupStudent(
  request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  try {
    const teacher = await requireSessionUser(request);
    requireRole(teacher, "teacher");
    const { groupId } = await context.params;
    await requireTeacherGroup(teacher.id, groupId);

    const body = (await request.json()) as AddStudentBody;
    let studentUserId = body.studentUserId?.trim();

    let generatedPassword: string | undefined;

    if (!studentUserId) {
      const email = body.email?.trim();
      const name = body.name?.trim();
      if (body.password !== undefined && body.password !== "") {
        throw new HttpError(
          "password cannot be set when creating a student; a one-time password is generated server-side",
          400,
        );
      }
      if (!email || !name) {
        return json(
          {
            error: "Provide studentUserId or email and name to create a student",
          },
          { status: 400 },
        );
      }
      const created = await createAppUserWithGeneratedPassword(request, {
        email,
        name,
      });
      studentUserId = created.user.id;
      generatedPassword = created.password;
    } else {
      await requireExistingStudentUserId(studentUserId);
    }

    await getDb()
      .insert(groupStudents)
      .values({ group_id: groupId, student_user_id: studentUserId })
      .onConflictDoNothing();

    return json(
      { groupId, studentUserId, ...(generatedPassword ? { password: generatedPassword } : {}) },
      { status: 201 },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export const POST = withApiRateLimit(postGroupStudent);
