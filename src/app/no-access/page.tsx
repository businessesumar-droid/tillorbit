import { AuthCard } from "@/components/auth-card";
import { Button } from "@/components/ui/button";
import { signOut } from "../login/actions";

export default function NoAccessPage() {
  return (
    <AuthCard>
      <div className="text-center">
        <h1 className="text-xl font-semibold">No store yet</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your account is not a member of any store yet. Please contact your store owner or BBP.
        </p>
      </div>
      <form action={signOut}>
        <Button type="submit" className="w-full">
          Log out
        </Button>
      </form>
    </AuthCard>
  );
}
