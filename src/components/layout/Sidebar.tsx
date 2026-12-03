import { useMe } from "@/api/accounts/user.ts";
import { LeaveFeedbackButton } from "@/components/layout/LeaveFeedbackButton.tsx";
import { useImpersonatingUser } from "@/components/admin/useImpersonation.ts";
import {
  isMenuItemVisible,
  items,
  LinkItemType,
} from "@/components/layout/menu-links.tsx";
import { Trans } from "@lingui/react/macro";
import { Link, useMatchRoute } from "@tanstack/react-router";
import { cn } from "@/lib/ui/cn";
import { useLocalStorage } from "usehooks-ts";
import Logo from "../icons/Logo";

export default function Sidebar() {
  const [isMinimized, setMinimized] = useLocalStorage(
    "sidebar-minimized",
    false,
  );
  const { me } = useMe();
  const [impersonatingUser] = useImpersonatingUser();

  return (
    <aside className="bg-base-200 sticky top-0 hidden h-full shrink-0 overflow-x-hidden overflow-y-auto lg:flex">
      {/* Chevron to minimize/maximize the desktop sidebar */}
      <button
        type="button"
        onClick={() => setMinimized((v) => !v)}
        className="hover:bg-base-300 absolute top-0 right-0 flex rounded-xl p-0.5"
      >
        <span
          className="icon-[material-symbols--chevron-left-rounded] text-base-content/30 text-2xl"
          style={{
            transform: isMinimized ? "rotate(180deg)" : "rotate(0deg)",
          }}
        />
      </button>

      {/* Menu items */}
      <div
        className={cn(
          "flex min-h-full flex-col items-start justify-start",
          !isMinimized ? "px-2" : "px-1",
        )}
      >
        <div className="border-b-base-content/20 mb-2.5 flex w-full items-center justify-center border-b p-2.5">
          <Link to="/" className="flex place-self-center">
            <Logo
              className={cn(!isMinimized ? "mt-2 size-16" : "mt-2 size-10")}
            />
          </Link>
        </div>

        <div className="flex w-full flex-col">
          {items.map((item, index) =>
            item.type === "separator" ? (
              <div
                key={index}
                className="bg-base-content/20 my-2 h-px w-full shrink-0 rounded-full"
              />
            ) : isMenuItemVisible(item, me, !!impersonatingUser) ? (
              <SidebarLink key={index} isMinimized={isMinimized} {...item} />
            ) : null,
          )}
        </div>

        <div className="my-4 flex grow" />

        {/* Social links */}
        <div
          className={cn(
            "flex place-self-center",
            !isMinimized ? "flex-row gap-2" : "flex-col",
          )}
        >
          <a
            href="https://github.com/one-zero-eight"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:bg-base300 rounded-field flex items-center justify-center p-1.5"
          >
            <span className="icon-[mdi--github] text-base-content/70 text-2xl" />
          </a>
          <a
            href="https://telegram.me/one_zero_eight"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:bg-base-300 rounded-field flex items-center justify-center p-1.5"
          >
            <span className="icon-[uil--telegram-alt] text-base-content/70 text-2xl" />
          </a>
        </div>

        <div className="items-center place-self-center">
          <Link
            to="/about"
            activeProps={{ className: "is-active" }}
            className="hover:bg-base-300 flex items-center justify-center rounded-xl p-2 transition-colors"
          >
            {isMinimized ? (
              <span className="icon-[material-symbols--info-outline-rounded] in-[.is-active]:text-primary text-base-content/70 text-2xl" />
            ) : (
              <span className="in-[.is-active]:selected in-[.is-active]:text-primary text-base-content/50 flex w-fit items-center text-base font-normal whitespace-nowrap in-[.is-active]:font-medium">
                <Trans>About us</Trans>
              </span>
            )}
          </Link>
        </div>

        {/* Leave feedback button */}
        <LeaveFeedbackButton isMinimized={isMinimized} className="mb-4" />
      </div>
    </aside>
  );
}

function SidebarLink({
  icon,
  title,
  badge,
  isMinimized,
  ...props
}: LinkItemType & {
  isMinimized: boolean;
}) {
  const matchRoute = useMatchRoute();
  const children = (
    <>
      {icon}
      {!isMinimized && (
        <div className="in-[.is-active]:selected text-base-content/50 ml-2 flex w-fit items-center text-base font-normal whitespace-nowrap in-[.is-active]:font-medium">
          {title}
        </div>
      )}
      {!isMinimized && (props.type === "external" || !!badge) && (
        <div className="text-base-content/50 flex w-min grow items-center justify-end">
          {props.type === "external" && (
            <span className="icon-[material-symbols--open-in-new-rounded] ml-2 text-sm" />
          )}
          {badge}
        </div>
      )}
    </>
  );

  if (props.type === "external") {
    return (
      <a
        className={cn(
          "text-base-content/50 hover:bg-base-300 flex w-full rounded-sm py-0.5 select-none",
          !isMinimized ? "px-2 text-2xl" : "justify-center px-0.5 text-2xl",
        )}
        target="_blank"
        rel="nofollow noreferrer"
        href={props.href}
      >
        {children}
      </a>
    );
  } else if (props.type === "local") {
    const {
      activeMatchTo,
      staff_only: _staff_only,
      innohassle_admin_only: _innohassle_admin_only,
      hideOnMore: _hideOnMore,
      type: _type,
      ...linkProps
    } = props;
    return (
      <Link
        className={cn(
          "text-base-content/50 hover:bg-base-300 flex w-full rounded-sm py-0.5 select-none",
          "[&.is-active]:text-primary",
          !isMinimized ? "px-2 text-2xl" : "justify-center px-0.5 text-2xl",
          activeMatchTo &&
            matchRoute({ to: activeMatchTo, fuzzy: true }) &&
            "is-active",
        )}
        activeProps={{ className: "is-active" }}
        {...linkProps}
      >
        {children}
      </Link>
    );
  }
}
