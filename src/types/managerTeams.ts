export interface TeamBrand { code: string; name: string }
export interface TeamPerson { id: string; name: string; email: string; brand_codes: string[] }
export interface TeamReviewer extends TeamPerson { manager_id: string | null }
export interface ManagerTeamsData {
  managers: TeamPerson[];
  reviewers: TeamReviewer[];
  brands: TeamBrand[];
  creator_count: number;
}
export interface UserBrandAccess {
  kind: "ADMIN" | "MANAGER" | "REVIEWER" | "CREATOR";
  brand_codes: string[];
  brands: TeamBrand[];
  all_brands: boolean;
  manager_id: string | null;
  manager_name: string | null;
}
export interface TeamMove {
  reviewer: TeamReviewer;
  manager: TeamPerson | null;
  fromName: string;
  addedBrands: TeamBrand[];
  removedBrands: TeamBrand[];
}
