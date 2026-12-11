import { SignIn } from "@clerk/nextjs";

export const metadata = { title: "Sign in" };

const appearance = {
  variables: {
    colorBackground: "#1b1f1c",
    colorText: "#e7e6df",
    colorPrimary: "#d9d3c3",
    colorInputBackground: "#121410",
    colorInputText: "#e7e6df",
    borderRadius: "2px",
  },
};

export default function SignInPage() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <section className="missing">
        <h1>Sign-in is not configured</h1>
        <p>Set the Clerk publishable key to open sign-in.</p>
      </section>
    );
  }
  return (
    <div className="auth-frame">
      <SignIn appearance={appearance} />
    </div>
  );
}
