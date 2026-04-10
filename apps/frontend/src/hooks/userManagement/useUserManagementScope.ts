import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "@/lib/api-client";

export type ScopeType =
  | "STATE"
  | "DISTRICT"
  | "BLOCK"
  | "TEHSIL"
  | "CIRCLE"
  | "DIVISION"
  | "VILLAGE"
  | "PROJECT";

export interface ScopeOption {
  id?: number;
  value?: string;
  name: string;
  code?: string;
}
