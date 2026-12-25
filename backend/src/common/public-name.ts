/** Nom affiché publiquement : prénom et initiale, pour ne pas exposer l'identité complète d'un client. */
export const publicName = (u: { firstName: string; lastName: string }) => `${u.firstName} ${u.lastName.charAt(0).toUpperCase()}.`;
