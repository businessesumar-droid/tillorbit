-- CREATE OR REPLACE only replaces a function with the EXACT SAME
-- signature; the previous migration's two new trailing params created
-- an overload instead of replacing the 7.1 version, which made every
-- 5-arg RPC call ambiguous (PostgREST error PGRST203, "Could not
-- choose the best candidate function"). Drop the old signature.
drop function if exists set_online_order_status(uuid, online_order_status, uuid, text, boolean);
