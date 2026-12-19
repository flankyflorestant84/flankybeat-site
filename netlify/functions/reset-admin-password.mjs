export default async (request) => {
  if (request.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      { status: 405 }
    );
  }

  const token = request.headers.get("authorization");
  const secretToken = process.env.ADMIN_RESET_TOKEN;

  if (!secretToken || token !== `Bearer ${secretToken}`) {
    return new Response(
      JSON.stringify({ error: "Unauthorized" }),
      { status: 401 }
    );
  }

  try {
    const { newPassword } = await request.json();

    if (
      typeof newPassword !== "string" ||
      newPassword.length < 12
    ) {
      return new Response(
        JSON.stringify({ error: "Password must contain at least 12 characters" }),
        { status: 400 }
      );
    }

    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;

    if (!url || !key) {
      throw new Error("Server configuration missing");
    }

    const headers = {
      apikey: key,
      Authorization: `Bearer ${key}`
    };

    const response = await fetch(
      `${url}/auth/v1/admin/users?per_page=100`,
      { headers }
    );

    if (!response.ok) {
      throw new Error("User lookup failed");
    }

    const data = await response.json();

    const user = data.users?.find(
      u => u.email?.toLowerCase() ===
      "flankyflorestant84@gmail.com"
    );

    if (!user) {
      throw new Error("User not found");
    }

    const update = await fetch(
      `${url}/auth/v1/admin/users/${user.id}`,
      {
        method: "PUT",
        headers: {
          ...headers,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          password: newPassword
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
    console.error("Admin password reset error:", error);

    return new Response(
      JSON.stringify({ error: "Password reset failed" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" }
      }
    );
  }
};
