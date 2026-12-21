import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

/**
 * Better Auth admin plugin roles: admin, teacher, student.
 * App-level group/category authorization lives in lib/access.ts.
 */
const statement = {
  ...defaultStatements,
} as const;

export const ac = createAccessControl(statement);

export const adminRole = ac.newRole({
  ...adminAc.statements,
});

/** May create student accounts via server routes; cannot read arbitrary users. */
export const teacherRole = ac.newRole({
  user: ["create"],
});

export const studentRole = ac.newRole({});
