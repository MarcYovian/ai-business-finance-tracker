export interface AccountTypeDTO {
  id: string;
  userId: string;
  code: string;
  name: string;
  icon?: string | null;
  color?: string | null;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAccountTypeDTO {
  name: string;
  code?: string;
  icon?: string | null;
  color?: string | null;
  sortOrder?: number;
}

export interface UpdateAccountTypeDTO {
  name?: string;
  icon?: string | null;
  color?: string | null;
  sortOrder?: number;
}

export interface IAccountTypeService {
  list(): Promise<AccountTypeDTO[]>;
  getById(id: string): Promise<AccountTypeDTO>;
  create(payload: CreateAccountTypeDTO): Promise<AccountTypeDTO>;
  update(id: string, payload: UpdateAccountTypeDTO): Promise<AccountTypeDTO>;
  delete(id: string): Promise<void>;
}
