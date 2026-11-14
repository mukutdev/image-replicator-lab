import React from 'react';
import { createRoot } from 'react-dom/client';
import { createRouter, createRootRoute, RouterProvider } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReferralPayouts, MyReferrals } from './components/referrals/ReferralPages';
import { ReferralBonusField } from './components/jobsanytime/ReferralBonus';
import { Toaster } from './components/ui/sonner';
import './styles.css';
export function mount(mode: string) {
 const client = new QueryClient({ defaultOptions: {queries:{retry:false,staleTime:Infinity}} });
 const row = { application_id:'22222222-2222-4222-8222-222222222222',job_id:'11111111-1111-4111-8111-111111111111',job_title:'Office administrator and customer care coordinator',job_slug:'office',candidate_name:'Alex Example',referrer_name:'Jordan Example',referrer_email:'',bonus:75,payout_state:'due',status:'hired',due_at:'2026-11-12',paid_on:null,flagged:true,applied_at:'2026-11-01',company_id:'company',company_name:'Example company',referrer_id:'referrer',flag_reason:'Please review this referral.' };
 client.setQueryData(['public','referral-settings'],{enabled:true,min_bonus:75});
 client.setQueryData(['employer','referrals','check'],[row]);
 client.setQueryData(['admin','referrals','check',null,false],[row]);
 client.setQueryData(['referrals','check','mine'],{totals:{total_earned:75,total_paid:0,total_due:75,referrals:1},items:[{...row,company_name:'Example company'}]});
 client.setQueryData(['referrals','check','links'],[{job_id:row.job_id,job_title:row.job_title,job_slug:'office',code:'ABC123',referral_bonus:75,job_open:true,referrals:1,created_at:'2026-11-01'}]);
 function Demo(){const [value,setValue]=React.useState('');return <QueryClientProvider client={client}><main className="mx-auto max-w-6xl p-4">{mode==='mine'?<MyReferrals userId="check"/>:mode==='form'?<ReferralBonusField value={value} onChange={setValue}/>:<ReferralPayouts userId="check" admin={mode==='admin'}/>}</main><Toaster/></QueryClientProvider>}
 const root = createRootRoute({component:Demo});
 const router=createRouter({routeTree:root});
 document.body.innerHTML='<div id="referral-check"></div>';
 const el=document.getElementById('referral-check');if(el)createRoot(el).render(<RouterProvider router={router}/>);
}
