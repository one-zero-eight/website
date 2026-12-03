import { useMe } from "@/api/accounts/user.ts";
import Tooltip from "@/components/common/Tooltip.tsx";
import { LeaveFeedbackButton } from "@/components/layout/LeaveFeedbackButton.tsx";
import { SwitchLocaleButton } from "@/components/layout/SwitchLocaleButton.tsx";
import SwitchThemeButton from "@/components/layout/SwitchThemeButton.tsx";
import UserMenu from "@/components/layout/UserMenu.tsx";
import { useImpersonatingUser } from "@/components/admin/useImpersonation.ts";
import {
  isMenuItemVisible,
  items,
  LinkItemType,
} from "@/components/layout/menu-links.tsx";
import { Trans, useLingui } from "@lingui/react/macro";
import { Link, useMatchRoute } from "@tanstack/react-router";
import { cn } from "@/lib/ui/cn";

export function MorePage() {
  const { me } = useMe();
  const [impersonatingUser] = useImpersonatingUser();
  const { t } = useLingui();

  return (
    <div className="flex min-h-full flex-col items-start justify-start">
      {/* Social links */}
      <div className="flex w-full gap-2 px-2">
        <Tooltip content={t`GitHub`}>
          <a
            href="https://github.com/one-zero-eight"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:bg-base-300 flex items-center justify-center rounded-xl p-2"
          >
            <span className="icon-[mdi--github] text-base-content/70 text-3xl" />
          </a>
        </Tooltip>
        <Tooltip content={t`Telegram`}>
          <a
            href="https://telegram.me/one_zero_eight"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:bg-base-300 flex items-center justify-center rounded-xl p-2"
          >
            <span className="icon-[uil--telegram-alt] text-base-content/70 text-3xl" />
          </a>
        </Tooltip>
        <div className="flex grow"></div>
        {/* <ToggleSnowButton /> // Disable snow */}
        <SwitchLocaleButton />
        <SwitchThemeButton />
        <div className="py-2 pr-2">
          <UserMenu isMobile={false} isSidebar={false} />
        </div>
      </div>
      <div className="bg-base-content/10 my-1 h-0.5 w-full rounded-full" />

      {items
        .filter((item) => !item.hideOnMore)
        .map((item, index) =>
          item.type === "separator" ? (
            <div
              key={index}
              className="bg-base-content/10 my-1 h-0.5 w-full shrink-0 rounded-full"
            />
          ) : isMenuItemVisible(item, me, !!impersonatingUser) ? (
            <MenuLink key={index} {...item} />
          ) : null,
        )}

      <div className="my-2">
        <Link
          to="/about"
          activeProps={{ className: "is-active" }}
          className="hover:bg-base-300 flex rounded-xl px-4 py-2 transition-colors"
        >
          <span className="in-[.is-active]:selected in-[.is-active]:text-primary text-base-content/50 flex w-fit items-center text-base font-normal whitespace-nowrap in-[.is-active]:font-medium">
            <Trans>About us</Trans>
          </span>
        </Link>
      </div>

      <LeaveFeedbackButton isMorePage={true} />
    </div>
  );
}

function MenuLink({ icon, title, badge, ...props }: LinkItemType) {
  const matchRoute = useMatchRoute();
  const children = (
    <>
      {icon}
      <div className="in-[.is-active]:selected text-base-content/70 ml-2 flex w-fit items-center text-base font-normal whitespace-nowrap">
        {title}
      </div>
      {(props.type === "external" || !!badge) && (
        <div className="flex w-min grow items-center">
          {props.type === "external" && (
            <span className="icon-[material-symbols--open-in-new-rounded] ml-1 text-base" />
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
          "text-base-content/70 hover:bg-base-300 flex w-full rounded-xl py-2 select-none",
          "px-4 text-2xl",
        )}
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
          "text-base-content/70 hover:bg-base-300 flex w-full rounded-xl py-2 select-none",
          "[&.is-active]:text-primary",
          "px-4 text-2xl",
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
