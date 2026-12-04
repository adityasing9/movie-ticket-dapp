import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("MovieTicketBookingModule", (m) => {
  const movieTicketBooking = m.contract("MovieTicketBooking");

  return { movieTicketBooking };
});
