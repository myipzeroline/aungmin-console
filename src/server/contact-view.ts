import "server-only";
import { maskAccount, maskPhone } from "@/domain/banks";
import { can, type Employee } from "@/server/services/employee-auth";

/** Phone and bank numbers in full only for staff allowed to contact members or pay them. */
export const contactView = (viewer: Pick<Employee, "permissions">) => {
  const full = can(viewer, "members.contact");
  return {
    phone: (p: string | null) => (full ? p : p ? maskPhone(p) : null),
    account: (a: string | null) => (full ? a : a ? maskAccount(a) : null),
  };
};
