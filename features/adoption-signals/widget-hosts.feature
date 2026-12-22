Feature: Widget hosts
  The unit is the website that shows the widget, not its viewers.

  @R10 @P1 @slice-8 @pending
  Scenario: A widget on an unrelated site
    Given the public host "shop.example.net" shows the widget without the project's marker
    When an agent lists the live hosts
    Then "shop.example.net" is displayed but not verified

  @R10 @P1 @slice-8 @pending
  Scenario: A host with the marker is verified
    Given the public host "blog.example.net" shows the widget with the project's marker
    When an agent lists the live hosts
    Then "blog.example.net" is displayed and verified

  @R10 @P1 @slice-8 @pending
  Scenario Outline: A host that isn't public is ignored
    Given the host "<host>" requests the widget
    When an agent lists the live hosts
    Then "<host>" is not listed
    And no check was sent to "<host>"

    Examples:
      | host             |
      | localhost        |
      | 10.0.0.8         |
      | intranet.local   |
      | 169.254.169.254  |

  @R10 @P1 @slice-8 @pending
  Scenario: A check can't be used against the host
    Given the public host "shop.example.net" answers every check with a redirect
    When it requests the widget 100 times in one day
    Then one check was sent to "shop.example.net"
    And the redirect was not followed

  @R10 @P1 @slice-8 @pending
  Scenario: A host still live after 30 days
    Given the public host "blog.example.net" first showed the widget on "2026-11-10"
    When it requests the widget on "2026-12-14"
    Then the funnel "host" counts 1 at "live_30_days"

  @R10 @P1 @slice-8 @pending
  Scenario: Viewers of a widget leave no trace
    Given the public host "blog.example.net" shows the widget with the project's marker
    When a viewer at the address "192.0.2.9" loads that page
    Then nothing stored contains "192.0.2.9"
    And no cookie is set
