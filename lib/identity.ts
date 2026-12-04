import { isMockMode, MOCK_USER } from "@/lib/ggg/mock";
import { createServiceClient } from "@/lib/supabase/server";

export type AccountIdentity = {
  id: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
};

export async function loadAccountIdentity(userId: string): Promise<AccountIdentity> {
  if (isMockMode()) {
    const isMockUser = userId === MOCK_USER.id;
    return {
      id: userId,
      email: isMockUser ? MOCK_USER.email : null,
      emailVerified: isMockUser,
      displayName: null
    };
  }

  const supabase = createServiceClient();
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  if (error || !data.user) {
    return { id: userId, email: null, emailVerified: false, displayName: null };
  }

  const metadata = data.user.user_metadata;
  const displayName =
    metadata && typeof metadata === "object" && "full_name" in metadata && typeof metadata.full_name === "string"
      ? metadata.full_name
      : null;

  return {
    id: data.user.id,
    email: data.user.email ?? null,
    emailVerified: Boolean(data.user.email_confirmed_at),
    displayName
  };
}
