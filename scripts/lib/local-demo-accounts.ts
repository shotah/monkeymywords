export type LocalDemoAccount = {
  email: string;
  password: string;
  name: string;
  role: "teacher" | "student";
};

export const LOCAL_DEMO_ACCOUNTS = {
  teacher: {
    email: "fiona.g@example.net",
    password: "MonkeyTeacher123!",
    name: "Fiona Teacher",
    role: "teacher" as const,
  },
  student: {
    email: "nina.v@example.com",
    password: "MonkeyStudent123!",
    name: "Nina Student",
    role: "student" as const,
  },
} satisfies Record<"teacher" | "student", LocalDemoAccount>;
