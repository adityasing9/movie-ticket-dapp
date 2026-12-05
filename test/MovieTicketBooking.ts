import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseEther, getAddress } from "viem";
import { network } from "hardhat";

describe("MovieTicketBooking", async function () {
  const { viem, networkHelpers } = await network.create();
  const [organizer, buyer1, buyer2] = await viem.getWalletClients();
  const ticketPrice = parseEther("0.1");

  async function deployFixture() {
    const booking = await viem.deployContract("MovieTicketBooking");
    return { booking };
  }

  it("should create a show and store details", async function () {
    const { booking } = await networkHelpers.loadFixture(deployFixture);

    await viem.assertions.emitWithArgs(
      booking.write.createShow(["Inception", ticketPrice, 10n], {
        account: organizer.account,
      }),
      booking,
      "ShowCreated",
      [0n, "Inception", getAddress(organizer.account.address), ticketPrice, 10n],
    );

    const [movieName, showOrganizer, price, totalSeats] =
      await booking.read.getShowDetails([0n]);

    assert.equal(movieName, "Inception");
    assert.equal(getAddress(showOrganizer), getAddress(organizer.account.address));
    assert.equal(price, ticketPrice);
    assert.equal(totalSeats, 10n);
    assert.equal(await booking.read.nextShowId(), 1n);
  });

  it("should revert when creating a show with invalid inputs", async function () {
    const { booking } = await networkHelpers.loadFixture(deployFixture);

    await viem.assertions.revertWith(
      booking.write.createShow(["", ticketPrice, 10n]),
      "Movie name required",
    );
    await viem.assertions.revertWith(
      booking.write.createShow(["Inception", ticketPrice, 0n]),
      "Seats must be 1-100",
    );
    await viem.assertions.revertWith(
      booking.write.createShow(["Inception", ticketPrice, 101n]),
      "Seats must be 1-100",
    );
  });

  it("should book an available seat and emit TicketBooked", async function () {
    const { booking } = await networkHelpers.loadFixture(deployFixture);
    await booking.write.createShow(["Interstellar", ticketPrice, 5n], {
      account: organizer.account,
    });

    await viem.assertions.emitWithArgs(
      booking.write.bookSeat([0n, 2n], {
        account: buyer1.account,
        value: ticketPrice,
      }),
      booking,
      "TicketBooked",
      [0n, 2n, getAddress(buyer1.account.address)],
    );

    const [isBooked, owner] = await booking.read.getSeatStatus([0n, 2n]);
    assert.equal(isBooked, true);
    assert.equal(getAddress(owner), getAddress(buyer1.account.address));
  });

  it("should revert on double-booking or incorrect payment", async function () {
    const { booking } = await networkHelpers.loadFixture(deployFixture);
    await booking.write.createShow(["Dune", ticketPrice, 5n], {
      account: organizer.account,
    });

    await booking.write.bookSeat([0n, 1n], {
      account: buyer1.account,
      value: ticketPrice,
    });

    await viem.assertions.revertWith(
      booking.write.bookSeat([0n, 1n], {
        account: buyer2.account,
        value: ticketPrice,
      }),
      "Seat already booked",
    );

    await viem.assertions.revertWith(
      booking.write.bookSeat([0n, 2n], {
        account: buyer2.account,
        value: parseEther("0.05"),
      }),
      "Send exact ticket price",
    );
  });

  it("should allow seat owner to cancel ticket and receive ETH refund", async function () {
    const { booking } = await networkHelpers.loadFixture(deployFixture);
    await booking.write.createShow(["The Matrix", ticketPrice, 5n], {
      account: organizer.account,
    });

    await booking.write.bookSeat([0n, 0n], {
      account: buyer1.account,
      value: ticketPrice,
    });

    // Non-owner cannot cancel
    await viem.assertions.revertWith(
      booking.write.cancelTicket([0n, 0n], { account: buyer2.account }),
      "Not your ticket",
    );

    // Owner cancels and receives full ticketPrice refund
    await viem.assertions.balancesHaveChanged(
      booking.write.cancelTicket([0n, 0n], { account: buyer1.account }),
      [
        { address: buyer1.account.address, amount: ticketPrice },
        { address: booking.address, amount: -ticketPrice },
      ],
    );

    const [isBooked, owner] = await booking.read.getSeatStatus([0n, 0n]);
    assert.equal(isBooked, false);
    assert.equal(owner, "0x0000000000000000000000000000000000000000");

    // Seat can be booked again after cancellation
    await booking.write.bookSeat([0n, 0n], {
      account: buyer2.account,
      value: ticketPrice,
    });
    const [rebooked, newOwner] = await booking.read.getSeatStatus([0n, 0n]);
    assert.equal(rebooked, true);
    assert.equal(getAddress(newOwner), getAddress(buyer2.account.address));
  });

  it("should allow only the organizer to withdraw collected funds", async function () {
    const { booking } = await networkHelpers.loadFixture(deployFixture);
    await booking.write.createShow(["Oppenheimer", ticketPrice, 5n], {
      account: organizer.account,
    });

    await booking.write.bookSeat([0n, 0n], {
      account: buyer1.account,
      value: ticketPrice,
    });
    await booking.write.bookSeat([0n, 1n], {
      account: buyer2.account,
      value: ticketPrice,
    });

    // Non-organizer cannot withdraw
    await viem.assertions.revertWith(
      booking.write.withdrawFunds([0n], { account: buyer1.account }),
      "Only organizer",
    );

    const expectedTotal = ticketPrice * 2n;

    await viem.assertions.balancesHaveChanged(
      booking.write.withdrawFunds([0n], { account: organizer.account }),
      [
        { address: organizer.account.address, amount: expectedTotal },
        { address: booking.address, amount: -expectedTotal },
      ],
    );

    // Subsequent withdraw with 0 funds reverts
    await viem.assertions.revertWith(
      booking.write.withdrawFunds([0n], { account: organizer.account }),
      "No funds",
    );
  });

  it("should allow only the organizer to remove a show with zero escrow", async function () {
    const { booking } = await networkHelpers.loadFixture(deployFixture);
    await booking.write.createShow(["Tenet", ticketPrice, 5n], {
      account: organizer.account,
    });

    await booking.write.bookSeat([0n, 0n], {
      account: buyer1.account,
      value: ticketPrice,
    });

    // Non-organizer cannot remove
    await viem.assertions.revertWith(
      booking.write.removeShow([0n], { account: buyer1.account }),
      "Only organizer",
    );

    // Cannot remove while escrow has funds
    await viem.assertions.revertWith(
      booking.write.removeShow([0n], { account: organizer.account }),
      "Withdraw or refund active bookings first",
    );

    // Withdraw funds, then remove show
    await booking.write.withdrawFunds([0n], { account: organizer.account });

    await viem.assertions.emitWithArgs(
      booking.write.removeShow([0n], { account: organizer.account }),
      booking,
      "ShowRemoved",
      [0n, getAddress(organizer.account.address)],
    );

    assert.equal(await booking.read.showExists([0n]), false);
    await viem.assertions.revertWith(
      booking.read.getShowDetails([0n]),
      "Show does not exist",
    );
  });

  it("should report initial seat availability and revert on invalid seat or show", async function () {
    const { booking } = await networkHelpers.loadFixture(deployFixture);

    await viem.assertions.revertWith(
      booking.read.getSeatStatus([0n, 0n]),
      "Show does not exist",
    );

    await booking.write.createShow(["Arrival", ticketPrice, 3n], {
      account: organizer.account,
    });

    for (let seat = 0n; seat < 3n; seat++) {
      const [isBooked, owner] = await booking.read.getSeatStatus([0n, seat]);
      assert.equal(isBooked, false);
      assert.equal(owner, "0x0000000000000000000000000000000000000000");
    }

    await viem.assertions.revertWith(
      booking.read.getSeatStatus([0n, 3n]),
      "Invalid seat",
    );
    await viem.assertions.revertWith(
      booking.write.bookSeat([0n, 3n], {
        account: buyer1.account,
        value: ticketPrice,
      }),
      "Invalid seat",
    );
    await viem.assertions.revertWith(
      booking.write.bookSeat([99n, 0n], {
        account: buyer1.account,
        value: ticketPrice,
      }),
      "Show does not exist",
    );
  });
});
