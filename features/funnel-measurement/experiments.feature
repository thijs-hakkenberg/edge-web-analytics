Feature: Experiments
  One declared experiment at a time, with its sample and end set beforehand.

  @R17 @P1 @slice-9 @pending
  Scenario: An experiment stays consistent
    Given a browser saved on variant "b"
    When it opens "/"
    And it reports "copy_install"
    Then it saw variant "b"
    And the experiment counts 1 conversion for variant "b"

  @R17 @P1 @slice-9 @pending
  Scenario: No winner before the planned sample
    Given an experiment that has reached half its planned sample
    When an agent asks for the experiment
    Then the answer warns "sample_not_reached"

  @R7 @R17 @P1 @slice-9 @pending
  Scenario: A browser that refuses always sees the original
    Given a browser that sends Global Privacy Control
    When it opens "/" 20 times
    Then it saw variant "a"
    And no exposure is counted
