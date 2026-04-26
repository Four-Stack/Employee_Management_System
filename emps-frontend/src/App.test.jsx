import { render, screen } from "@testing-library/react";
import App from "./App";

test("renders login screen for unauthenticated users", async () => {
  render(<App />);
  expect(await screen.findByText(/Sign in to continue/i)).toBeInTheDocument();
});
