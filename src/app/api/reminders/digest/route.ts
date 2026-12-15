import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";
import { reminderDay, shouldSendDigest, digestText } from "../../../../lib/reminders";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
export async function GET(request: Request) {
  const secret=process.env.CRON_SECRET;
  const received=request.headers.get("authorization") || "";
  const expected=`Bearer ${secret}`;
  if(!secret || Buffer.byteLength(received)!==Buffer.byteLength(expected) || !timingSafeEqual(Buffer.from(received),Buffer.from(expected)))return Response.json({error:"Unauthorized"},{status:401});
  if(process.env.REMINDERS_ENABLED!=="true" || process.env.VERCEL_ENV!=="production")return Response.json({status:"disabled"});
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resend=process.env.RESEND_API_KEY, from=process.env.REMINDER_FROM_EMAIL, app=process.env.APP_BASE_URL;
  if(!url || !key || !resend || !from || !app)return Response.json({error:"Reminder configuration incomplete"},{status:503});
  let origin: URL;try{origin=new URL(app);if(origin.protocol!=="https:")throw new Error();}catch{return Response.json({error:"Invalid app URL"},{status:503});}
  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const now=new Date(), day=reminderDay(now);let attempted=0,accepted=0,failed=0,skipped=0;
  // Bounded pilot: fail clearly rather than silently ignoring recipients beyond the limit.
  const {data:prefs,error}=await client.from("reminder_preferences").select("user_id,frequency").neq("frequency","off").limit(21);
  if(error)return Response.json({error:"Unable to load reminder preferences"},{status:503});
  if((prefs?.length || 0)>20)return Response.json({error:"Pilot recipient limit reached; configure paginated scheduling before expanding."},{status:503});
  for(const pref of prefs || []) {
    if(!shouldSendDigest(pref.frequency,now)){skipped++;continue;}
    const {data:apps,error:appsError}=await client.from("applications").select("id").eq("user_id",pref.user_id).neq("stage","Closed");
    if(appsError){failed++;continue;}
    if(!apps?.length){skipped++;continue;}
    const {count,error:taskError}=await client.from("next_actions").select("id",{count:"exact",head:true}).eq("user_id",pref.user_id).eq("status","pending").lte("due_date",day).in("application_id",apps.map(a=>a.id));
    if(taskError){failed++;continue;}if(!count){skipped++;continue;}
    const {data:{user},error:userError}=await client.auth.admin.getUserById(pref.user_id);
    if(userError || !user?.email || !user.email_confirmed_at){skipped++;continue;}
    // Recheck consent immediately before claiming the send.
    const {data:latest,error:latestError}=await client.from("reminder_preferences").select("frequency").eq("user_id",pref.user_id).single();
    if(latestError || !shouldSendDigest(latest?.frequency || "off",now)){skipped++;continue;}
    const {error:claimError}=await client.from("reminder_deliveries").insert({user_id:pref.user_id,digest_date:day,status:"attempted"});
    if(claimError){if(claimError.code==="23505")skipped++;else failed++;continue;}
    attempted++;
    // At most one attempt per user/day. Unknown failures require operator review, not blind retries.
    let status="failed";
    try {
      const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${resend}`,"Content-Type":"application/json","Idempotency-Key":`digest-${pref.user_id}-${day}`},body:JSON.stringify({from,to:[user.email],subject:"Your Job Tracker tasks",text:digestText(count,origin.origin+"/applications")}),signal:AbortSignal.timeout(8000)});
      if(response.ok){status="accepted";accepted++;}else failed++;
    }catch{failed++;}
    const {error:recordError}=await client.from("reminder_deliveries").update({status}).eq("user_id",pref.user_id).eq("digest_date",day);
    if(recordError)failed++;
  }
  return Response.json({attempted,accepted,failed,skipped},{status:failed?503:200});
}
