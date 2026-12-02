export enum Role {
  Admin = 'ADMIN',
  Pharmacist = 'PHARMACIST',
  Patient = 'PATIENT',
}

/** Ролі персоналу аптеки: керують каталогом і бачать рецептурні ліки та всі замовлення. */
export const STAFF_ROLES: readonly Role[] = [Role.Admin, Role.Pharmacist];

export const isStaff = (role?: Role): boolean =>
  role !== undefined && STAFF_ROLES.includes(role);
