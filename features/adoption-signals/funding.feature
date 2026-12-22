Feature: Pledges and fundraiser clicks

  @R11 @P1 @slice-8 @pending
  Scenario: A fundraiser click without a pledge
    Given a browser that first visited from "hn" on "2026-12-14"
    When it follows the fundraiser link 2 times
    Then the metric "fundraiser_clicks" is 1
    And the metric "pledges" is 0
    And the funnel "fund" counts 0 at "pledge" for entry week "2026-W51"

  @R11 @P1 @slice-8 @pending
  Scenario: A pledge is counted without the person's details
    Given a browser that first visited from "hn" on "2026-12-14"
    When it pledges 25 euros as "ada@example.org"
    Then the metric "pledges" is 1
    And nothing stored contains "ada@example.org"

  @R11 @P1 @slice-8 @pending
  Scenario: A bot on the fundraiser link is redirected and not counted
    Given a client that never runs JavaScript
    When it follows the fundraiser link 2 times
    Then the metric "fundraiser_clicks" is 0
    And it is redirected to the configured fundraiser

  @R11 @P1 @slice-8 @pending
  Scenario: Donations are shown beside clicks, not joined to them
    Given the fundraiser reports 3 donations
    When an agent asks for the funnel "fund"
    Then the step "donated" is marked as not linked
    And the step "donated" has the confidence "external"
