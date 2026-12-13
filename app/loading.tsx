import { Loader } from "@/components/Loader";

/** Shown while a view's code is still on its way (slow connection, first visit to a route). */
export default function Loading() {
  return <Loader className="route-loader" />;
}
