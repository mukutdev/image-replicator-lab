import { describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { adminRpc, dollarsToCents, reorder } from "./admin-rpc";
describe("existing admin contracts", () => {
 it("preserves exact server errors", async () => { rpc.mockResolvedValueOnce({data:null,error:{message:"Hide this category instead. It has jobs."}}); await expect(adminRpc("admin_delete_category",{_slug:"office"})).rejects.toThrow("Hide this category instead. It has jobs."); });
 it("sends full order including hidden rows", async () => {rpc.mockResolvedValueOnce({data:null,error:null}); await adminRpc("admin_reorder_categories",{_slugs:reorder(["office","hidden","sales"],2,-1)}); expect(rpc).toHaveBeenLastCalledWith("admin_reorder_categories",{_slugs:["office","sales","hidden"]});});
 it("rounds dollars into cents",()=>{expect(dollarsToCents("89.35")).toBe(8935);expect(dollarsToCents("0.50")).toBe(50);expect(()=>dollarsToCents("-1")).toThrow();});
 it("creates with null slug",async()=>{rpc.mockResolvedValueOnce({data:{},error:null});await adminRpc("admin_save_category",{_slug:null as unknown as string,_name:"Pets",_icon:"Dog",_keywords:["pets"],_popular:false});expect(rpc).toHaveBeenLastCalledWith("admin_save_category",{_slug:null,_name:"Pets",_icon:"Dog",_keywords:["pets"],_popular:false});});
});
