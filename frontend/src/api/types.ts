export type Role = 'USER' | 'ADMIN';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface Session {
  token: string;
  user: AuthUser;
}

export type LoginResponse = Session;

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}
