(() => {
  const { url, publishableKey } = window.PLEIADE_SUPABASE || {};
  const message = document.querySelector("#authMessage");
  if (!window.supabase || !url || !publishableKey) {
    message.textContent = "Le service de compte n’est pas configuré.";
    return;
  }
  const client = window.supabase.createClient(url, publishableKey);
  const form = document.querySelector("#authForm");
  const loginTab = document.querySelector("#loginTab");
  const signupTab = document.querySelector("#signupTab");
  const title = document.querySelector("#authTitle");
  const submit = document.querySelector("#authSubmit");
  let mode = "login";

  async function redirectByRole() {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError) throw userError;
    if (!userData.user) return;

    const { data: profile, error: profileError } = await client
      .from("profiles")
      .select("role, active")
      .eq("id", userData.user.id)
      .single();
    if (profileError) throw profileError;
    if (!profile.active) throw new Error("Ce compte est désactivé. Contactez Pléiade Tech.");

    window.location.assign(profile.role === "customer" ? "index.html" : "dashboard.html");
  }

  function setMode(nextMode) {
    mode = nextMode;
    const signup = mode === "signup";
    document.querySelector("#signupFields").hidden = !signup;
    document.querySelector("#confirmPasswordField").hidden = !signup;
    document.querySelector("#termsField").hidden = !signup;
    form.elements.fullName.required = signup;
    form.elements.phone.required = signup;
    form.elements.confirmPassword.required = signup;
    form.elements.terms.required = signup;
    form.elements.password.autocomplete = signup ? "new-password" : "current-password";
    title.textContent = signup ? "Créer un compte client" : "Connectez-vous";
    submit.textContent = signup ? "Créer mon compte" : "Se connecter";
    loginTab.classList.toggle("selected", !signup);
    signupTab.classList.toggle("selected", signup);
    message.textContent = "";
  }

  loginTab.addEventListener("click", () => setMode("login"));
  signupTab.addEventListener("click", () => setMode("signup"));
  setMode("login");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    message.textContent = "";
    submit.disabled = true;
    try {
      const email = form.elements.email.value.trim();
      const password = form.elements.password.value;
      if (mode === "signup") {
        if (password !== form.elements.confirmPassword.value) {
          throw new Error("Les mots de passe ne correspondent pas.");
        }
        if (!form.elements.terms.checked) {
          throw new Error("Vous devez accepter les conditions d’utilisation.");
        }
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: form.elements.fullName.value.trim(),
              phone: form.elements.phone.value.trim(),
              terms_accepted: true,
              terms_version: "2026-12-02-draft"
            }
          }
        });
        if (error) throw error;
        if (!data.session) {
          message.textContent = "Compte créé, mais Supabase exige encore une confirmation par e-mail. Pour une connexion immédiate, désactivez « Confirm email » dans Supabase, sous Authentication → Providers → Email.";
          form.reset();
          return;
        }
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }

      await redirectByRole();
    } catch (error) {
      message.textContent = error.message || "Impossible de traiter cette demande.";
    } finally {
      submit.disabled = false;
    }
  });

  client.auth.getSession().then(async ({ data, error }) => {
    if (error) {
      message.textContent = error.message;
      return;
    }
    if (data.session) {
      try {
        await redirectByRole();
      } catch (routeError) {
        message.textContent = routeError.message || "Impossible de charger le profil du compte.";
      }
    }
  });
})();
