export interface IPartyContact {
  _id?: string;
  department: string;
  contactPerson: string;
  phone?: string;
  email?: string;
  isDefault?: boolean;
}

export interface IParty {
  _id?: string;
  partyCode: string;
  name: string;
  address?: string;
  gstNo?: string;
  phone?: string;
  email?: string;
  notes?: string;
  contacts: IPartyContact[];
  createdAt?: string | Date;
  updatedAt?: string | Date;
}
