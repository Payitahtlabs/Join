/**
 * Compares two contacts by rendered fields.
 * @param {Contact} leftContact - First contact.
 * @param {Contact} rightContact - Second contact.
 * @returns {boolean} True when contacts are equal by relevant fields.
 * @category Contacts
 * @subcategory Validation
 */
function areContactsEqualByFields(leftContact, rightContact) {
	if (!leftContact || !rightContact) return false;
	if (leftContact.id !== rightContact.id) return false;
	if (leftContact.name !== rightContact.name) return false;
	if (leftContact.email !== rightContact.email) return false;
	if (leftContact.phone !== rightContact.phone) return false;
	if ((leftContact.color || '') !== (rightContact.color || '')) return false;
	return (leftContact.createdAt || 0) === (rightContact.createdAt || 0);
}


/**
 * Compares two contact lists by relevant rendered fields.
 * @param {Array<Contact>} left - First list.
 * @param {Array<Contact>} right - Second list.
 * @returns {boolean} True when both lists are equivalent for rendering.
 * @category Contacts
 * @subcategory Validation
 */
function areContactListsEqual(left, right) {
	if (left.length !== right.length) return false;
	for (let index = 0; index < left.length; index += 1) {
		if (!areContactsEqualByFields(left[index], right[index])) return false;
	}
	return true;
}
