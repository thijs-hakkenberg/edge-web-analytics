Feature: Installs
  A terminal has no cookie, so an install is counted on its own.

  @R4 @P0 @slice-5 @pending
  Scenario: An install from a terminal
    Given a terminal in "NL"
    When it runs the install command for version "1.2.0" on "linux-x86_64"
    Then the metric "install_script_fetches" is 1
    And the metric "installs" for "version" "1.2.0" is 1
    And the funnel "adopt" marks "script_fetched" as not linked

  @R4 @P0 @slice-5 @pending
  Scenario: A checksum file is not an install
    Given a terminal in "NL"
    When it downloads "/dl/1.2.0/SHA256SUMS"
    Then the metric "installs" is 0
    And the download is redirected to the fixed release address

  @R4 @P0 @slice-5 @pending
  Scenario Outline: A download path can't redirect elsewhere
    Given a terminal in "NL"
    When it downloads "<path>"
    Then the download is refused

    Examples:
      | path                                    |
      | /dl/1.2.0/../../evil                    |
      | /dl/1.2.0/https:%2F%2Fevil.example.net  |
      | /dl/latest%0d%0aX:1/a.tar.gz            |

  @R4 @P0 @slice-5 @pending
  Scenario: A crawler that reads the install script is not counted
    Given a declared crawler
    When it opens "/install.sh"
    Then the metric "install_script_fetches" is 0

  @R4 @P0 @slice-5 @pending
  Scenario: Automated builds are reported apart
    Given a terminal in an automated build
    When it runs the install command for version "1.2.0" on "linux-x86_64"
    Then the metric "installs" for "automated" "true" is 1

  @R4 @R8 @P0 @slice-5 @pending
  Scenario: Installing works while collection is down
    Given the site object is unavailable
    And a terminal in "NL"
    When it runs the install command for version "1.2.0" on "linux-x86_64"
    Then the download is redirected to the fixed release address

  @R4 @P0 @slice-5 @pending
  Scenario: Until releases use the download path, the code host's totals stand in
    Given the code host reports 40 downloads of version "1.1.0"
    When the daily totals are read
    Then the metric "external_totals" is 40
    And the metric "installs" is 0
