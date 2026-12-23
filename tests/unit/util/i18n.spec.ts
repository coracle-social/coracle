import {describe, expect, it} from "vitest"
import {currencyOptions, getCurrencyOption} from "../../../src/util/i18n"

describe("currency options", () => {
  it("has one option per currency code", () => {
    const codes = currencyOptions.map(c => c.code)

    expect(new Set(codes).size).toEqual(codes.length)
  })

  it("knows Nano (XNO)", () => {
    expect(getCurrencyOption("XNO")).toEqual({name: "Nano", symbol: "Ӿ", code: "XNO"})
  })

  it("falls back for an unknown code", () => {
    expect(getCurrencyOption("ZZZ")).toEqual({name: "ZZZ", symbol: "$", code: "ZZZ"})
  })
})
