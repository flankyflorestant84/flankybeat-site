export default async (request) => {
  if (request.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      { status: 405 }
    );
  }

  try {
    const { email, newPassword } = await request.json();

    if (
      email !== "flankyflorestant84@gmail.com" ||
      typeof newPassword !== "string" ||
      newPassword.length < 12
    ) {
      return new Response(
        JSON.stringify({ error: "Invalid request" }),
        { status: 400 }
      );
    }

    const url = process.env.SUPABASE_URL;
    const secret = process.env.SUPABASE_SECRET_KEY;

    if (!url || !secret) {
      throw new Error("Server configuration missing");
    }

    const lookup = await fetch(
      `${url}/auth/v1/admin/users?per_page=100`,
      {
        headers: {
          apikey: secret,
          Authorization: `Bearer ${secret}`
        }
      }
    );

    if (!lookup.ok) {
      throw new Error("Could not find admin account");
    }

    const data = await lookup.json();
    const user = data.users?.find(
      (u) => u.email?.toLowerCase() === email.toLowerCase()
    );

    if (!user) {
      throw new Error("Admin account not found");
    }

    const update = await fetch(
      `${url}/auth/v1/admin/users/${user.id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          apikey: secret,
          Authorization: `Bearer ${secret}`
        },
        body: JSON.stringify({
          password: newPassword,
          email_confirm: true
        })
      }
    );

    if (!update.ok) {
      throw new Error("Password update failed");
    }

    return new Response(
      JSON.stringify({ success: true }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" }
      }
    );

  } catch (error) {
    return new Response(
      JSON.stringify({ error: "Password reset failed" }),
      { status: 500 }
    );
  }
};
