import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
const rpc=vi.hoisted(()=>vi.fn());
const select=vi.hoisted(()=>vi.fn());
vi.mock("@/integrations/supabase/client",()=>({supabase:{rpc,from:vi.fn(()=>({select}))}}));
vi.mock("@/lib/public-data.functions",()=>({readCategoryTree:async()=>{const result=await rpc("category_tree");if(result.error)throw new Error(result.error.message);return result.data;}}));
import { categories, applyCategoryTree, categoryIcon, ICONS, loadCategories } from "./categories";
import { PRICING, applyPrices, loadPrices } from "./plans";
const initialCategories=[...categories],initialPrices=structuredClone(PRICING);
afterEach(()=>{categories.splice(0,categories.length,...initialCategories);Object.assign(PRICING,structuredClone(initialPrices));});
describe("live public settings",()=>{
 const tree=[{slug:"pet-care",name:"Pet care",icon:"Dog",keywords:["dog"],popular:true,sort_order:1,subcategories:[{slug:"dog-walker",name:"Dog walker",keywords:["walk"]}]}];
 it("replaces categories in place with stable ids and mapped icons",()=>{const same=categories;applyCategoryTree(tree);expect(categories).toBe(same);expect(categories[0]).toMatchObject({id:"pet-care",active:true,sortOrder:1,icon:ICONS["Dog"]});expect(categories[0]?.subcategories[0]?.id).toBe("pet-care_dog-walker");expect(categoryIcon("Unknown")).toBe(ICONS["Briefcase"]);});
 it("deduplicates category reads with ten minute freshness",async()=>{rpc.mockResolvedValue({data:tree,error:null});rpc.mockClear();const qc=new QueryClient();await Promise.all([loadCategories(qc),loadCategories(qc)]);await loadCategories(qc);expect(rpc).toHaveBeenCalledTimes(1);expect(rpc).toHaveBeenCalledWith("category_tree");qc.clear();});
 it("maps amounts and clears missing post allowances",()=>{const keys=["post_standard","post_featured","pack_3","employer_monthly","recruiter_pro","recruiter_agency","addon_featured_upgrade","addon_whatsapp_round","extra_video_5","overage_voice","overage_video"];applyPrices(keys.map((key,i)=>({key,cents:(i+1)*123})));expect([PRICING.posts.standard.price,PRICING.posts.featured.price,PRICING.pack.price,...PRICING.monthly.map(p=>p.price),PRICING.addOns.featuredUpgrade,PRICING.addOns.extraWhatsAppRound,PRICING.extraVideo.price,PRICING.overflow.voice,PRICING.overflow.video]).toEqual(keys.map((_,i)=>(i+1)*123/100));expect(PRICING.posts.standard.interviews).toBe(0);});
 it("selects only public price columns",async()=>{select.mockResolvedValue({data:[{key:"post_standard",cents:9999}],error:null});const qc=new QueryClient();await loadPrices(qc);expect(select).toHaveBeenCalledWith("key,label,cents,kind,charged_at_checkout,note,sort_order,quantity,includes,interviews_included");expect(PRICING.posts.standard.price).toBe(99.99);qc.clear();});
});
