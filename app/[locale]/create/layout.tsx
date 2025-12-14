/**
 * Create Route Layout
 * 
 * Extended timeout configuration for video generation and processing operations.
 * Video generation can take several minutes, so we set a longer timeout here.
 */

// Configure max duration for server actions in the create route (in seconds)
// Set to 10 minutes (600s) for long-running video generation operations
// This overrides the root layout's maxDuration for this specific route
export const maxDuration = 600;

export default function CreateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

